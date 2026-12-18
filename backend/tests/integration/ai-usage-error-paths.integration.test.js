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
  withAnalyzeMocks,
  withMockedClaudeParse,
} from "../helpers/mock-anthropic.js";

const analyze = (transcript = "Alice: I will ship the fix tomorrow.") =>
  request({
    method: "POST",
    path: "/api/meetings/analyze",
    body: { transcript },
  });

describe("AI usage preservation on error paths (single agent)", () => {
  it("invalid input returns the single call's usage, cost and reason", async () => {
    await withAnalyzeMocks(
      {
        inputValidation: { status: "invalid", reason: "Not a conversation" },
        analysis: createEmptyAnalysis(),
        analysisUsage: { input_tokens: 40, output_tokens: 8 },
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
        assert.equal(res.body.usageBreakdown, undefined);
        assert.ok(res.body.cost.amount != null);
        assert.deepEqual(res.body.inputValidation, {
          status: "invalid",
          reason: "Not a conversation",
        });
        assert.equal(res.body.modelInfo.analysis.status, "completed");
        assert.equal(res.body.modelInfo.analysis.modelId, env.CLAUDE_MODEL);
        assert.equal(
          res.body.modelInfo.analysis.effort,
          env.CLAUDE_ANALYSIS_EFFORT,
        );
      },
    );
  });

  it("timeout has no usage and reports the analysis as failed", async () => {
    await withAnalyzeMocks(
      { analysis: new APIConnectionTimeoutError({ message: "timeout" }) },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 504);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_TIMEOUT);
        assert.equal(res.body.usage, undefined);
        assert.equal(res.body.cost, undefined);
        assert.equal(res.body.analysis, undefined);
        assert.equal(res.body.modelInfo.analysis.status, "failed");
      },
    );
  });

  it("connection failure maps to CLAUDE_CONNECTION_ERROR", async () => {
    await withAnalyzeMocks(
      { analysis: new APIConnectionError({ message: "offline" }) },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 502);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_CONNECTION_ERROR);
      },
    );
  });

  it("keeps usage on refusal", async () => {
    await withMockedClaudeParse(
      async () => ({
        ...createParseResponse(createEmptyAnalysis(), {
          model: env.CLAUDE_MODEL,
          usage: { input_tokens: 100, output_tokens: 40 },
        }),
        stop_reason: "refusal",
      }),
      async () => {
        const res = await analyze();
        assert.equal(res.status, 422);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_REFUSAL);
        assert.equal(res.body.usage.inputTokens, 100);
        assert.equal(res.body.usage.outputTokens, 40);
        assert.equal(res.body.analysis, undefined);
      },
    );
  });

  it("keeps usage on max_tokens", async () => {
    await withMockedClaudeParse(
      async () => ({
        stop_reason: "max_tokens",
        model: env.CLAUDE_MODEL,
        parsed_output: null,
        usage: { input_tokens: 200, output_tokens: 8192 },
      }),
      async () => {
        const res = await analyze();
        assert.equal(res.status, 422);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_MAX_TOKENS);
        assert.equal(res.body.usage.inputTokens, 200);
        assert.equal(res.body.usage.outputTokens, 8192);
      },
    );
  });

  it("keeps usage on parse failure", async () => {
    await withMockedClaudeParse(
      async () => ({
        stop_reason: "end_turn",
        model: env.CLAUDE_MODEL,
        parsed_output: null,
        usage: { input_tokens: 90, output_tokens: 12 },
      }),
      async () => {
        const res = await analyze();
        assert.equal(res.status, 502);
        assert.equal(res.body.error.code, ERROR_CODES.CLAUDE_PARSE_ERROR);
        assert.equal(res.body.usage.inputTokens, 90);
      },
    );
  });

  it("successful analysis returns usage, cost and a single-stage modelInfo", async () => {
    await withAnalyzeMocks(
      {
        analysis: createEmptyAnalysis(),
        analysisUsage: { input_tokens: 50, output_tokens: 20 },
        analysisModel: env.CLAUDE_MODEL,
      },
      async () => {
        const res = await analyze();
        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.equal(res.body.data.usage.inputTokens, 50);
        assert.equal(res.body.data.usage.outputTokens, 20);
        assert.equal(res.body.data.usageBreakdown, undefined);
        assert.equal(res.body.data.costBreakdown, undefined);
        assert.deepEqual(Object.keys(res.body.data.modelInfo), ["analysis"]);
        assert.equal(res.body.data.modelInfo.analysis.modelId, env.CLAUDE_MODEL);
        assert.equal(
          res.body.data.modelInfo.analysis.effort,
          env.CLAUDE_ANALYSIS_EFFORT,
        );
        assert.equal(res.body.data.modelInfo.analysis.status, "completed");
      },
    );
  });
});