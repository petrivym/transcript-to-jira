import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
} from "@anthropic-ai/sdk";

import { createAppError } from "../../src/errors/app-error.js";
import { ERROR_CODES } from "../../src/constants/errors.js";
import { request } from "../helpers.js";
import {
  createEmptyAnalysis,
  createParseResponse,
  withAnalyzePipelineMocks,
} from "../helpers/mock-anthropic.js";

const VALID_TRANSCRIPT =
  "MAT01-ERROR-PATH: John will investigate the login issue by Friday.";

const assertSafeErrorBody = (body) => {
  assert.equal(typeof body?.error?.code, "string");
  assert.equal(typeof body?.error?.message, "string");
  assert.deepEqual(Object.keys(body.error).sort(), ["code", "message"]);

  const serialized = JSON.stringify(body).toLowerCase();
  assert.equal(serialized.includes("sk-"), false);
  assert.equal(serialized.includes("api_key"), false);
  assert.equal(serialized.includes("anthropic_api_key"), false);
  assert.equal(body.success, undefined);
  assert.equal(body.data?.analysis, undefined);
};

describe("MAT-01 Phase 4 — mocked Claude error handling", () => {
  it("maps authentication failure to CLAUDE_AUTH_ERROR without crashing", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: new AuthenticationError(
          401,
          undefined,
          "invalid x-api-key",
          new Headers(),
        ),
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 500);
        assert.equal(response.body.error.code, "CLAUDE_AUTH_ERROR");
        assertSafeErrorBody(response.body);
      },
    );
  });

  it("maps rate limit responses to 429 CLAUDE_API_ERROR", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: APIError.generate(
          429,
          undefined,
          "rate limit exceeded",
          new Headers(),
        ),
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 429);
        assert.equal(response.body.error.code, "CLAUDE_API_ERROR");
        assert.match(response.body.error.message, /rate limit/i);
        assertSafeErrorBody(response.body);
      },
    );
  });

  it("maps network/connection failure to CLAUDE_CONNECTION_ERROR", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: new APIConnectionError({ message: "socket hang up" }),
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 502);
        assert.equal(response.body.error.code, "CLAUDE_CONNECTION_ERROR");
        assertSafeErrorBody(response.body);
      },
    );
  });

  it("maps request timeout to CLAUDE_TIMEOUT", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: new APIConnectionTimeoutError({
          message: "Request timed out.",
        }),
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 504);
        assert.equal(response.body.error.code, "CLAUDE_TIMEOUT");
        assertSafeErrorBody(response.body);
      },
    );
  });

  it("maps missing parsed_output to CLAUDE_PARSE_ERROR", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: () => {
          const response = createParseResponse(createEmptyAnalysis());
          response.parsed_output = null;
          return response;
        },
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 502);
        assert.equal(response.body.error.code, "CLAUDE_PARSE_ERROR");
        assertSafeErrorBody(response.body);
      },
    );
  });

  it("maps structured-output SDK parse failures to CLAUDE_ANALYSIS_ERROR", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: new Error("Failed to parse structured output"),
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 500);
        assert.equal(response.body.error.code, "CLAUDE_ANALYSIS_ERROR");
        assertSafeErrorBody(response.body);
      },
    );
  });

  it("maps invalid response structure (schema rejection) without returning fabricated analysis", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: createAppError(ERROR_CODES.CLAUDE_PARSE_ERROR),
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 502);
        assert.equal(response.body.error.code, "CLAUDE_PARSE_ERROR");
        assertSafeErrorBody(response.body);
      },
    );
  });

  it("maps missing required schema fields via parse failure path", async () => {
    await withAnalyzePipelineMocks(
      {
        analysis: () => ({
          stop_reason: "end_turn",
          model: "claude-mock-test",
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      },
      async () => {
        const response = await request({
          method: "POST",
          path: "/api/meetings/analyze",
          body: { transcript: VALID_TRANSCRIPT },
        });

        assert.equal(response.status, 502);
        assert.equal(response.body.error.code, "CLAUDE_PARSE_ERROR");
        assertSafeErrorBody(response.body);
      },
    );
  });
});
