import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { request } from "./helpers.js";

describe("POST /api/meetings/analyze", () => {
  it("rejects a missing transcript with VALIDATION_ERROR", async () => {
    const response = await request({
      method: "POST",
      path: "/api/meetings/analyze",
      body: {},
    });

    assert.equal(response.status, 400);
    assert.equal(response.body?.error?.code, "VALIDATION_ERROR");
    assert.equal(typeof response.body?.error?.message, "string");
    assert.match(response.body.error.message, /transcript/i);
  });

  it("rejects an empty transcript with VALIDATION_ERROR", async () => {
    const response = await request({
      method: "POST",
      path: "/api/meetings/analyze",
      body: { transcript: "   " },
    });

    assert.equal(response.status, 400);
    assert.deepEqual(Object.keys(response.body?.error ?? {}).sort(), [
      "code",
      "message",
    ]);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
    assert.match(response.body.error.message, /empty/i);
  });

  it("returns NOT_IMPLEMENTED for a valid transcript", async () => {
    const response = await request({
      method: "POST",
      path: "/api/meetings/analyze",
      body: {
        transcript: "John: I will investigate the login issue.",
      },
    });

    assert.equal(response.status, 501);
    assert.deepEqual(response.body, {
      error: {
        code: "NOT_IMPLEMENTED",
        message: "Meeting analysis is not implemented yet.",
      },
    });
  });
});
