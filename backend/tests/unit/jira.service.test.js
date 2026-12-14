import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";

import { AppError } from "../../src/errors/app-error.js";
import {
  createJiraIssues,
  getJiraProjectIssueTypes,
  getJiraProjects,
  testJiraConnection,
  textToAdf,
  withJiraFetch,
} from "../../src/services/jira.service.js";

const TEST_CONFIG = {
  baseUrl: "https://example.atlassian.net",
  email: "tester@example.com",
  apiToken: "test-token-value",
};

/**
 * @param {number} status
 * @param {unknown} body
 * @returns {Response}
 */
const jsonResponse = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/**
 * @param {unknown} value
 * @returns {string}
 */
const asJson = (value) => JSON.stringify(value);

describe("testJiraConnection", () => {
  it("returns connected user on success", async () => {
    /** @type {RequestInit | undefined} */
    let capturedInit;

    await withJiraFetch(
      async (url, init) => {
        assert.equal(url, "https://example.atlassian.net/rest/api/3/myself");
        capturedInit = init;
        return jsonResponse(200, { displayName: "Jira User" });
      },
      async () => {
        const result = await testJiraConnection({ config: TEST_CONFIG });

        assert.deepEqual(result, {
          connected: true,
          user: { displayName: "Jira User" },
        });
      },
    );

    assert.ok(capturedInit?.headers);
    const headers = new Headers(capturedInit.headers);
    assert.match(headers.get("Authorization") ?? "", /^Basic /);
    assert.equal(headers.get("Accept"), "application/json");
  });

  it("maps HTTP 401 to JIRA_AUTH_ERROR", async () => {
    await withJiraFetch(
      async () => jsonResponse(401, { message: "nope" }),
      async () => {
        await assert.rejects(
          () => testJiraConnection({ config: TEST_CONFIG }),
          (error) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.code, "JIRA_AUTH_ERROR");
            assert.equal(error.statusCode, 401);
            assert.doesNotMatch(error.message, /test-token-value/i);
            assert.doesNotMatch(error.message, /tester@example.com/i);
            return true;
          },
        );
      },
    );
  });

  it("maps HTTP 403 to JIRA_FORBIDDEN", async () => {
    await withJiraFetch(
      async () => jsonResponse(403, { message: "forbidden" }),
      async () => {
        await assert.rejects(
          () => testJiraConnection({ config: TEST_CONFIG }),
          (error) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.code, "JIRA_FORBIDDEN");
            assert.equal(error.statusCode, 403);
            return true;
          },
        );
      },
    );
  });

  it("maps network failures to JIRA_CONNECTION_ERROR", async () => {
    await withJiraFetch(
      async () => {
        throw new TypeError("fetch failed");
      },
      async () => {
        await assert.rejects(
          () => testJiraConnection({ config: TEST_CONFIG }),
          (error) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.code, "JIRA_CONNECTION_ERROR");
            assert.equal(error.statusCode, 502);
            return true;
          },
        );
      },
    );
  });

  it("rejects missing configuration", async () => {
    await assert.rejects(
      () =>
        testJiraConnection({
          config: { baseUrl: "", email: "", apiToken: "" },
        }),
      (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.code, "JIRA_NOT_CONFIGURED");
        assert.equal(error.statusCode, 503);
        return true;
      },
    );
  });

  it("rejects unexpected payloads without leaking credentials", async () => {
    const consoleError = mock.method(console, "error", () => {});

    try {
      await withJiraFetch(
        async () => jsonResponse(200, { accountId: "x" }),
        async () => {
          await assert.rejects(
            () => testJiraConnection({ config: TEST_CONFIG }),
            (error) => {
              assert.ok(error instanceof AppError);
              assert.equal(error.code, "JIRA_API_ERROR");
              const serialized = asJson(error);
              assert.doesNotMatch(serialized, /test-token-value/i);
              assert.doesNotMatch(serialized, /Basic /i);
              assert.doesNotMatch(serialized, /tester@example.com/i);
              return true;
            },
          );
        },
      );

      for (const call of consoleError.mock.calls) {
        const serialized = asJson(call.arguments);
        assert.doesNotMatch(serialized, /test-token-value/i);
        assert.doesNotMatch(serialized, /Basic /i);
        assert.doesNotMatch(serialized, /Authorization/i);
      }
    } finally {
      consoleError.mock.restore();
    }
  });
});

describe("getJiraProjects", () => {
  it("returns mapped projects across multiple pages", async () => {
    let calls = 0;

    await withJiraFetch(
      async () => {
        calls += 1;
        if (calls === 1) {
          return jsonResponse(200, {
            isLast: false,
            total: 2,
            values: [{ id: 10001, key: "PROJ", name: "Internal Platform" }],
          });
        }
        return jsonResponse(200, {
          isLast: true,
          total: 2,
          values: [{ id: "10002", key: "DEV", name: "Development" }],
        });
      },
      async () => {
        const result = await getJiraProjects({ config: TEST_CONFIG });
        assert.deepEqual(result, {
          projects: [
            { id: "10001", key: "PROJ", name: "Internal Platform" },
            { id: "10002", key: "DEV", name: "Development" },
          ],
        });
      },
    );
  });

  it("rejects malformed project items as JIRA_API_ERROR", async () => {
    await withJiraFetch(
      async () => jsonResponse(200, { isLast: true, values: [{ id: "1" }] }),
      async () => {
        await assert.rejects(
          () => getJiraProjects({ config: TEST_CONFIG }),
          (error) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.code, "JIRA_API_ERROR");
            return true;
          },
        );
      },
    );
  });
});

describe("getJiraProjectIssueTypes", () => {
  it("returns mapped issue types from values or issueTypes key", async () => {
    await withJiraFetch(
      async () =>
        jsonResponse(200, {
          values: [
            {
              id: "10043",
              name: "Task",
              description: "A small piece of work.",
              subtask: false,
            },
          ],
          isLast: true,
        }),
      async () => {
        const result = await getJiraProjectIssueTypes("TJT", {
          config: TEST_CONFIG,
        });
        assert.deepEqual(result, {
          issueTypes: [
            {
              id: "10043",
              name: "Task",
              description: "A small piece of work.",
              subtask: false,
            },
          ],
        });
      },
    );
  });

  it("rejects invalid project key with VALIDATION_ERROR", async () => {
    await assert.rejects(
      () => getJiraProjectIssueTypes("bad key!", { config: TEST_CONFIG }),
      (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.code, "VALIDATION_ERROR");
        assert.equal(error.statusCode, 400);
        return true;
      },
    );
  });

  it("rejects unexpected issue types response with JIRA_API_ERROR", async () => {
    await withJiraFetch(
      async () => jsonResponse(200, { unexpected: [] }),
      async () => {
        await assert.rejects(
          () => getJiraProjectIssueTypes("TJT", { config: TEST_CONFIG }),
          (error) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.code, "JIRA_API_ERROR");
            return true;
          },
        );
      },
    );
  });
});

describe("textToAdf", () => {
  it("returns undefined for empty or whitespace text", () => {
    assert.equal(textToAdf(""), undefined);
    assert.equal(textToAdf("   \n  "), undefined);
  });

  it("converts multi-paragraph text with line breaks to ADF", () => {
    assert.deepEqual(textToAdf("First line\nSecond line\n\nNext para"), {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "First line" },
            { type: "hardBreak" },
            { type: "text", text: "Second line" },
          ],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Next para" }],
        },
      ],
    });
  });
});

describe("createJiraIssues", () => {
  it("records network failures and unexpected payloads per issue without failing the batch", async () => {
    let call = 0;

    await withJiraFetch(
      async () => {
        call += 1;
        if (call === 1) {
          throw new TypeError("network down");
        }
        if (call === 2) {
          return jsonResponse(201, { missingKey: true });
        }
        return jsonResponse(201, { id: "555", key: "TJT-55" });
      },
      async () => {
        const result = await createJiraIssues(
          {
            projectKey: "TJT",
            issueTypeId: "10043",
            issues: [
              { clientId: "a1", summary: "Network fail" },
              { clientId: "a2", summary: "Bad payload" },
              { clientId: "a3", summary: "Succeeds" },
            ],
          },
          { config: TEST_CONFIG },
        );

        assert.deepEqual(result.summary, { total: 3, created: 1, failed: 2 });
        assert.equal(result.results[0].status, "failed");
        assert.match(result.results[0].error ?? "", /unable to reach jira/i);
        assert.equal(result.results[1].status, "failed");
        assert.match(result.results[1].error ?? "", /unexpected response/i);
        assert.equal(result.results[2].status, "created");
        assert.equal(result.results[2].key, "TJT-55");
        assert.equal(
          result.results[2].url,
          "https://example.atlassian.net/browse/TJT-55",
        );
      },
    );
  });
});
