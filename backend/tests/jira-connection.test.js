import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";

import { withJiraConfig, withJiraFetch } from "../src/services/jira.service.js";
import { request } from "./helpers.js";

const ROUTE_CONFIG = {
  baseUrl: "https://example.atlassian.net",
  email: "route-tester@example.com",
  apiToken: "route-test-token",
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

describe("GET /api/integrations/jira/test-connection", () => {
  it("returns connected user on success", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async (url, init) => {
          assert.equal(
            String(url),
            "https://example.atlassian.net/rest/api/3/myself",
          );
          const headers = new Headers(init?.headers);
          assert.match(headers.get("Authorization") ?? "", /^Basic /);
          return jsonResponse(200, {
            displayName: "Jira User",
            emailAddress: "should-not-leak@example.com",
          });
        },
        async () => {
          const response = await request({
            path: "/api/integrations/jira/test-connection",
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, {
            connected: true,
            user: { displayName: "Jira User" },
          });

          const serialized = JSON.stringify(response.body);
          assert.doesNotMatch(serialized, /should-not-leak@example.com/i);
          assert.doesNotMatch(serialized, /route-test-token/i);
          assert.doesNotMatch(serialized, /route-tester@example.com/i);
          assert.doesNotMatch(serialized, /Authorization/i);
        },
      );
    });
  });

  it("returns 401 for invalid credentials", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(401, { message: "no" }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/test-connection",
          });

          assert.equal(response.status, 401);
          assert.equal(response.body?.error?.code, "JIRA_AUTH_ERROR");
          assert.equal(typeof response.body?.error?.message, "string");
          const serialized = JSON.stringify(response.body);
          assert.doesNotMatch(serialized, /route-test-token/i);
          assert.doesNotMatch(serialized, /Basic /i);
        },
      );
    });
  });

  it("returns 403 for insufficient permissions", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(403, { message: "denied" }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/test-connection",
          });

          assert.equal(response.status, 403);
          assert.equal(response.body?.error?.code, "JIRA_FORBIDDEN");
        },
      );
    });
  });

  it("returns 502 for network failures", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => {
          throw new TypeError("fetch failed");
        },
        async () => {
          const response = await request({
            path: "/api/integrations/jira/test-connection",
          });

          assert.equal(response.status, 502);
          assert.equal(response.body?.error?.code, "JIRA_CONNECTION_ERROR");
        },
      );
    });
  });

  it("returns 503 when Jira is not configured", async () => {
    await withJiraConfig({}, async () => {
      const response = await request({
        path: "/api/integrations/jira/test-connection",
      });

      assert.equal(response.status, 503);
      assert.equal(response.body?.error?.code, "JIRA_NOT_CONFIGURED");
    });
  });

  it("does not log credentials on unexpected failures", async () => {
    const consoleError = mock.method(console, "error", () => {});

    try {
      await withJiraConfig(ROUTE_CONFIG, async () => {
        await withJiraFetch(
          async () => jsonResponse(500, { error: "boom" }),
          async () => {
            const response = await request({
              path: "/api/integrations/jira/test-connection",
            });

            assert.equal(response.status, 502);
            assert.equal(response.body?.error?.code, "JIRA_API_ERROR");
          },
        );
      });

      for (const call of consoleError.mock.calls) {
        const serialized = JSON.stringify(call.arguments);
        assert.doesNotMatch(serialized, /route-test-token/i);
        assert.doesNotMatch(serialized, /route-tester@example.com/i);
        assert.doesNotMatch(serialized, /Authorization/i);
        assert.doesNotMatch(serialized, /Basic /i);
      }
    } finally {
      consoleError.mock.restore();
    }
  });
});

describe("GET /api/integrations/jira/projects", () => {
  it("returns paginated Jira projects on success", async () => {
    let callCount = 0;

    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async (url) => {
          callCount += 1;
          if (callCount === 1) {
            assert.match(
              String(url),
              /\/rest\/api\/3\/project\/search\?startAt=0&maxResults=50$/,
            );
            return jsonResponse(200, {
              isLast: false,
              total: 2,
              values: [{ id: "10001", key: "PROJ", name: "Internal Platform" }],
            });
          }
          assert.match(
            String(url),
            /\/rest\/api\/3\/project\/search\?startAt=1&maxResults=50$/,
          );
          return jsonResponse(200, {
            isLast: true,
            total: 2,
            values: [{ id: "10002", key: "DEV", name: "Development" }],
          });
        },
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects",
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, {
            projects: [
              { id: "10001", key: "PROJ", name: "Internal Platform" },
              { id: "10002", key: "DEV", name: "Development" },
            ],
          });
        },
      );
    });
  });

  it("returns an empty list when Jira returns no projects", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(200, { isLast: true, values: [] }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects",
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, { projects: [] });
        },
      );
    });
  });

  it("returns 401 when Jira authentication fails", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(401, { message: "bad" }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects",
          });

          assert.equal(response.status, 401);
          assert.equal(response.body?.error?.code, "JIRA_AUTH_ERROR");
        },
      );
    });
  });

  it("returns 502 on unexpected Jira project payload", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(200, { unexpected: true }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects",
          });

          assert.equal(response.status, 502);
          assert.equal(response.body?.error?.code, "JIRA_API_ERROR");
        },
      );
    });
  });
});

describe("GET /api/integrations/jira/projects/:projectKey/issue-types", () => {
  it("returns creatable issue types for a project", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async (url) => {
          assert.match(
            String(url),
            /\/rest\/api\/3\/issue\/createmeta\/TJT\/issuetypes\?startAt=0&maxResults=50$/,
          );
          return jsonResponse(200, {
            total: 2,
            issueTypes: [
              {
                id: "10043",
                name: "Task",
                description: "A small piece of work.",
                subtask: false,
              },
              {
                id: "10042",
                name: "Bug",
                description: "A problem.",
                subtask: false,
              },
            ],
          });
        },
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects/TJT/issue-types",
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, {
            issueTypes: [
              {
                id: "10043",
                name: "Task",
                description: "A small piece of work.",
                subtask: false,
              },
              {
                id: "10042",
                name: "Bug",
                description: "A problem.",
                subtask: false,
              },
            ],
          });
        },
      );
    });
  });

  it("returns empty issueTypes when none are returned", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(200, { total: 0, issueTypes: [] }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects/TJT/issue-types",
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, { issueTypes: [] });
        },
      );
    });
  });

  it("returns 400 for an invalid project key", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      const response = await request({
        path: "/api/integrations/jira/projects/123-invalid!/issue-types",
      });

      assert.equal(response.status, 400);
      assert.equal(response.body?.error?.code, "VALIDATION_ERROR");
    });
  });

  it("returns 404 when Jira project does not exist", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(404, { errorMessages: ["Not found"] }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects/UNKNOWN/issue-types",
          });

          assert.equal(response.status, 404);
          assert.equal(response.body?.error?.code, "NOT_FOUND");
        },
      );
    });
  });

  it("returns 502 on Jira API failure", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(500, { error: "boom" }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/projects/TJT/issue-types",
          });

          assert.equal(response.status, 502);
          assert.equal(response.body?.error?.code, "JIRA_API_ERROR");
        },
      );
    });
  });
});

describe("POST /api/integrations/jira/issues", () => {
  it("creates issues with ADF description and returns IDs, keys, and URLs", async () => {
    /** @type {unknown[]} */
    const sentBodies = [];

    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async (url, init) => {
          assert.equal(
            String(url),
            "https://example.atlassian.net/rest/api/3/issue",
          );
          assert.equal(init?.method, "POST");
          sentBodies.push(JSON.parse(String(init?.body)));
          return jsonResponse(201, { id: "10100", key: "TJT-12" });
        },
        async () => {
          const response = await request({
            method: "POST",
            path: "/api/integrations/jira/issues",
            body: {
              projectKey: "TJT",
              issueTypeId: "10043",
              issues: [
                {
                  clientId: "action-1",
                  summary: "[AI-generated] Prepare dashboard",
                  description: "Line 1\nLine 2\n\nSecond paragraph",
                },
              ],
            },
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, {
            summary: { total: 1, created: 1, failed: 0 },
            results: [
              {
                index: 0,
                clientId: "action-1",
                summary: "[AI-generated] Prepare dashboard",
                status: "created",
                id: "10100",
                key: "TJT-12",
                url: "https://example.atlassian.net/browse/TJT-12",
              },
            ],
          });
        },
      );
    });

    assert.equal(sentBodies.length, 1);
    assert.deepEqual(sentBodies[0], {
      fields: {
        project: { key: "TJT" },
        issuetype: { id: "10043" },
        summary: "[AI-generated] Prepare dashboard",
        description: {
          type: "doc",
          version: 1,
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "Line 1" },
                { type: "hardBreak" },
                { type: "text", text: "Line 2" },
              ],
            },
            {
              type: "paragraph",
              content: [{ type: "text", text: "Second paragraph" }],
            },
          ],
        },
      },
    });
  });

  it("handles partial failures without aborting the batch", async () => {
    let call = 0;

    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => {
          call += 1;
          if (call === 1) {
            return jsonResponse(201, { id: "10101", key: "TJT-13" });
          }
          return jsonResponse(400, {
            errorMessages: ["Issue type is invalid."],
            errors: { summary: "Summary is too long." },
          });
        },
        async () => {
          const response = await request({
            method: "POST",
            path: "/api/integrations/jira/issues",
            body: {
              projectKey: "TJT",
              issueTypeId: "10043",
              issues: [
                { clientId: "a1", summary: "First task", description: "" },
                { clientId: "a2", summary: "Second task", description: "" },
              ],
            },
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body.summary, {
            total: 2,
            created: 1,
            failed: 1,
          });
          assert.equal(response.body.results[0].status, "created");
          assert.equal(response.body.results[0].key, "TJT-13");
          assert.equal(response.body.results[1].status, "failed");
          assert.match(response.body.results[1].error, /Issue type is invalid/);
        },
      );
    });
  });

  it("returns 400 when issues array is empty", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      const response = await request({
        method: "POST",
        path: "/api/integrations/jira/issues",
        body: { projectKey: "TJT", issueTypeId: "10043", issues: [] },
      });

      assert.equal(response.status, 400);
      assert.equal(response.body?.error?.code, "VALIDATION_ERROR");
    });
  });

  it("passes pre-built ADF description through directly to Jira REST API v3", async () => {
    /** @type {unknown[]} */
    const sentBodies = [];
    const adfDoc = {
      type: "doc",
      version: 1,
      content: [
        {
          type: "heading",
          attrs: { level: 3 },
          content: [{ type: "text", text: "Action description" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Structured ADF body" }],
        },
      ],
    };

    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async (_url, init) => {
          sentBodies.push(JSON.parse(String(init?.body)));
          return jsonResponse(201, { id: "10199", key: "TJT-99" });
        },
        async () => {
          const response = await request({
            method: "POST",
            path: "/api/integrations/jira/issues",
            body: {
              projectKey: "TJT",
              issues: [
                {
                  clientId: "a1",
                  issueTypeId: "10043",
                  summary: "[AI-generated] ADF issue",
                  description: adfDoc,
                },
              ],
            },
          });

          assert.equal(response.status, 200);
          assert.equal(response.body.summary.created, 1);
        },
      );
    });

    assert.deepEqual(sentBodies[0], {
      fields: {
        project: { key: "TJT" },
        issuetype: { id: "10043" },
        summary: "[AI-generated] ADF issue",
        description: adfDoc,
      },
    });
  });

  it("returns 503 when Jira is not configured", async () => {
    await withJiraConfig({}, async () => {
      const response = await request({
        method: "POST",
        path: "/api/integrations/jira/issues",
        body: {
          projectKey: "TJT",
          issueTypeId: "10043",
          issues: [{ summary: "Task" }],
        },
      });

      assert.equal(response.status, 503);
      assert.equal(response.body?.error?.code, "JIRA_NOT_CONFIGURED");
    });
  });
});

describe("GET /api/integrations/jira/boards", () => {
  it("returns mapped Jira boards from Agile API", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async (url) => {
          assert.match(
            String(url),
            /\/rest\/agile\/1\.0\/board\?startAt=0&maxResults=50$/,
          );
          return jsonResponse(200, {
            isLast: true,
            values: [
              {
                id: 12,
                name: "TJT board",
                type: "simple",
                location: {
                  projectId: 10033,
                  projectKey: "TJT",
                  projectName: "Transcript to Jira Test",
                },
              },
            ],
          });
        },
        async () => {
          const response = await request({
            path: "/api/integrations/jira/boards",
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, {
            boards: [
              {
                id: "12",
                name: "TJT board",
                type: "simple",
                project: {
                  id: "10033",
                  key: "TJT",
                  name: "Transcript to Jira Test",
                },
              },
            ],
          });
        },
      );
    });
  });
});

describe("GET /api/integrations/jira/boards/:boardId/projects", () => {
  it("returns associated projects for a board", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async (url) => {
          assert.match(
            String(url),
            /\/rest\/agile\/1\.0\/board\/12\/project\?startAt=0&maxResults=50$/,
          );
          return jsonResponse(200, {
            isLast: true,
            values: [
              { id: "10033", key: "TJT", name: "Transcript to Jira Test" },
              { id: "10000", key: "SCRUM", name: "Voice2Task" },
            ],
          });
        },
        async () => {
          const response = await request({
            path: "/api/integrations/jira/boards/12/projects",
          });

          assert.equal(response.status, 200);
          assert.deepEqual(response.body, {
            projects: [
              { id: "10033", key: "TJT", name: "Transcript to Jira Test" },
              { id: "10000", key: "SCRUM", name: "Voice2Task" },
            ],
          });
        },
      );
    });
  });

  it("returns 400 for a non-numeric boardId", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      const response = await request({
        path: "/api/integrations/jira/boards/not-a-number/projects",
      });

      assert.equal(response.status, 400);
      assert.equal(response.body?.error?.code, "VALIDATION_ERROR");
    });
  });

  it("returns 404 when board is not found", async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(
        async () => jsonResponse(404, { errorMessages: ["Not found"] }),
        async () => {
          const response = await request({
            path: "/api/integrations/jira/boards/999/projects",
          });

          assert.equal(response.status, 404);
          assert.equal(response.body?.error?.code, "NOT_FOUND");
        },
      );
    });
  });
});
