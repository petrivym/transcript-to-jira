import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  APIConnectionError,
  APIConnectionTimeoutError,
} from "@anthropic-ai/sdk";
import { ERROR_CODES } from "../../src/constants/errors.js";
import { env } from "../../src/config/env.js";
import { request } from "../helpers.js";
import {
  createEmptyAnalysis,
  createParseResponse,
  createPrevalidationParseResponse,
  withAnalyzePipelineMocks,
  withMockedClaudeParse,
} from "../helpers/mock-anthropic.js";

const analyze = (transcript = "Alice: I will ship the fix tomorrow.") =>
  request({
    method: "POST",
    path: "/api/meetings/analyze",
    body: { transcript },
  });

describe("AI usage preservation on error paths", () => {
  it("Haiku invalid returns only Haiku usage", async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: "invalid", reason: "Not a conversation" },
        preValidationUsage: { input_tokens: 40, output_tokens: 8 },
        analysis: createEmptyAnalysis(),
      },
      async () => {
        const res = await analyze("asdfghjkl");
        assert.equal(res.status, 422);
        assert.equal(
          res.body.error.code,
          ERROR_CODES.TRANSCRIPT_NOT_CONVERSATION,
        );
        assert.equal(res.body.usage.inputTokens, 40);
        assert.equal(res.body.usage.outputTokens, 8);
        assert.equal(res.body.usageBreakdown.preValidation.inputTokens, 40);
        assert.equal(res.body.usageBreakdown.analysis, null);
        assert.equal(res.body.analysis, undefined);
        assert.ok(res.body.cost.amount != null);
        assert.equal(res.body.modelInfo.preValidation.status, "completed");
        assert.equal(res.body.modelInfo.analysis.status, "not_started");
        assert.equal(res.body.modelInfo.analysis.modelId, env.CLAUDE_MODEL);
        assert.equal(
          res.body.modelInfo.analysis.effort,
          env.CLAUDE_ANALYSIS_EFFORT,
        );
      },
    );
  });

  it("retains Haiku usage when Sonnet times out", async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: "valid", reason: null },
        preValidationUsage: { input_tokens: 30, output_tokens: 5 },
        analysis: new APIConnectionTimeoutError({ message: "timeout" }),
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 504);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_TIMEOUT);
        assert.equal(res.body.usage.inputTokens, 30);
        assert.equal(res.body.usageBreakdown.preValidation.inputTokens, 30);
        assert.equal(res.body.usageBreakdown.analysis, null);
        assert.equal(res.body.preValidation.status, "valid");
        assert.equal(res.body.analysis, undefined);
        assert.equal(res.body.modelInfo.preValidation.status, "completed");
        assert.equal(res.body.modelInfo.analysis.status, "failed");
      },
    );
  });

  it("retains Haiku usage when Sonnet connection fails", async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: "valid", reason: null },
        preValidationUsage: { input_tokens: 22, output_tokens: 3 },
        analysis: new APIConnectionError({ message: "offline" }),
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 502);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_CONNECTION_ERROR);
        assert.equal(res.body.usage.inputTokens, 22);
        assert.equal(res.body.usageBreakdown.analysis, null);
      },
    );
  });

  it("aggregates Haiku and Sonnet usage on refusal", async () => {
    await withMockedClaudeParse(
      async (params) => {
        const isPrevalidationCall =
          !params.thinking &&
          Number(params.max_tokens) === env.CLAUDE_PREVALIDATION_MAX_TOKENS;
        if (isPrevalidationCall) {
          return createPrevalidationParseResponse(
            { status: "valid", reason: null },
            { usage: { input_tokens: 10, output_tokens: 2 } },
          );
        }
        return {
          ...createParseResponse(createEmptyAnalysis(), {
            model: env.CLAUDE_MODEL,
            usage: { input_tokens: 100, output_tokens: 40 },
          }),
          stop_reason: "refusal",
        };
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 422);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_REFUSAL);
        assert.equal(res.body.usage.inputTokens, 110);
        assert.equal(res.body.usage.outputTokens, 42);
        assert.equal(res.body.usageBreakdown.preValidation.inputTokens, 10);
        assert.equal(res.body.usageBreakdown.analysis.inputTokens, 100);
        assert.equal(res.body.analysis, undefined);
      },
    );
  });

  it("aggregates usage on Sonnet max_tokens", async () => {
    await withMockedClaudeParse(
      async (params) => {
        const isPrevalidationCall =
          !params.thinking &&
          Number(params.max_tokens) === env.CLAUDE_PREVALIDATION_MAX_TOKENS;
        if (isPrevalidationCall) {
          return createPrevalidationParseResponse(
            { status: "uncertain", reason: "short" },
            { usage: { input_tokens: 8, output_tokens: 2 } },
          );
        }
        return {
          stop_reason: "max_tokens",
          model: env.CLAUDE_MODEL,
          parsed_output: null,
          usage: { input_tokens: 200, output_tokens: 8192 },
        };
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 422);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_MAX_TOKENS);
        assert.equal(res.body.usage.inputTokens, 208);
        assert.equal(res.body.preValidation.status, "uncertain");
        assert.equal(res.body.usageBreakdown.analysis.outputTokens, 8192);
      },
    );
  });

  it("aggregates usage on Sonnet parse failure", async () => {
    await withMockedClaudeParse(
      async (params) => {
        const isPrevalidationCall =
          !params.thinking &&
          Number(params.max_tokens) === env.CLAUDE_PREVALIDATION_MAX_TOKENS;
        if (isPrevalidationCall) {
          return createPrevalidationParseResponse(
            { status: "valid", reason: null },
            { usage: { input_tokens: 15, output_tokens: 4 } },
          );
        }
        return {
          stop_reason: "end_turn",
          model: env.CLAUDE_MODEL,
          parsed_output: null,
          usage: { input_tokens: 90, output_tokens: 12 },
        };
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 502);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_PARSE_ERROR);
        assert.equal(res.body.usage.inputTokens, 105);
        assert.equal(res.body.usageBreakdown.analysis.inputTokens, 90);
      },
    );
  });

  it("successful Haiku + Sonnet still returns combined usage", async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: "valid", reason: null },
        preValidationUsage: { input_tokens: 11, output_tokens: 3 },
        analysis: createEmptyAnalysis(),
        analysisUsage: { input_tokens: 50, output_tokens: 20 },
        analysisModel: env.CLAUDE_MODEL,
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.data.usage.inputTokens, 61);
        assert.equal(res.body.data.usage.outputTokens, 23);
        assert.equal(
          res.body.data.usageBreakdown.preValidation.inputTokens,
          11,
        );
        assert.equal(res.body.data.usageBreakdown.analysis.inputTokens, 50);
        assert.equal(
          res.body.data.modelInfo.preValidation.modelId,
          env.CLAUDE_PREVALIDATION_MODEL,
        );
        assert.equal(
          res.body.data.modelInfo.analysis.modelId,
          env.CLAUDE_MODEL,
        );
        assert.equal(
          res.body.data.modelInfo.analysis.effort,
          env.CLAUDE_ANALYSIS_EFFORT,
        );
        assert.equal(res.body.data.modelInfo.analysis.status, "completed");
      },
    );
  });

  it("does not fabricate Sonnet usage when no response exists", async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: "valid", reason: null },
        preValidationUsage: { input_tokens: 18, output_tokens: 2 },
        analysis: new APIConnectionTimeoutError({ message: "timeout" }),
      },
      async () => {
        const res = await analyze();
        assert.equal(res.body.usageBreakdown.analysis, null);
        assert.equal(res.body.costBreakdown.analysis, null);
        assert.equal(res.body.usage.inputTokens, 18);
      },
    );
  });

  it("errors without usage still serialize code and message only", async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: new APIConnectionTimeoutError({ message: "timeout" }),
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 504);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_TIMEOUT);
        assert.equal(res.body.usage, undefined);
        assert.equal(res.body.cost, undefined);
      },
    );
  });
});
