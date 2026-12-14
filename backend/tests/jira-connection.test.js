import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import {
  withJiraConfig,
  withJiraFetch,
} from '../src/services/jira.service.js';
import { request } from './helpers.js';

const ROUTE_CONFIG = {
  baseUrl: 'https://example.atlassian.net',
  email: 'route-tester@example.com',
  apiToken: 'route-test-token',
};

/**
 * @param {number} status
 * @param {unknown} body
 * @returns {Response}
 */
const jsonResponse = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('GET /api/integrations/jira/test-connection', () => {
  it('returns connected user on success', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async (url, init) => {
        assert.equal(
          String(url),
          'https://example.atlassian.net/rest/api/3/myself',
        );
        const headers = new Headers(init?.headers);
        assert.match(headers.get('Authorization') ?? '', /^Basic /);
        return jsonResponse(200, {
          displayName: 'Jira User',
          emailAddress: 'should-not-leak@example.com',
        });
      }, async () => {
        const response = await request({
          path: '/api/integrations/jira/test-connection',
        });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, {
          connected: true,
          user: { displayName: 'Jira User' },
        });

        const serialized = JSON.stringify(response.body);
        assert.doesNotMatch(serialized, /should-not-leak@example.com/i);
        assert.doesNotMatch(serialized, /route-test-token/i);
        assert.doesNotMatch(serialized, /route-tester@example.com/i);
        assert.doesNotMatch(serialized, /Authorization/i);
      });
    });
  });

  it('returns 401 for invalid credentials', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(401, { message: 'no' }), async () => {
        const response = await request({
          path: '/api/integrations/jira/test-connection',
        });

        assert.equal(response.status, 401);
        assert.equal(response.body?.error?.code, 'JIRA_AUTH_ERROR');
        assert.equal(typeof response.body?.error?.message, 'string');
        const serialized = JSON.stringify(response.body);
        assert.doesNotMatch(serialized, /route-test-token/i);
        assert.doesNotMatch(serialized, /Basic /i);
      });
    });
  });

  it('returns 403 for insufficient permissions', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(403, { message: 'denied' }), async () => {
        const response = await request({
          path: '/api/integrations/jira/test-connection',
        });

        assert.equal(response.status, 403);
        assert.equal(response.body?.error?.code, 'JIRA_FORBIDDEN');
      });
    });
  });

  it('returns 502 for network failures', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => {
        throw new TypeError('fetch failed');
      }, async () => {
        const response = await request({
          path: '/api/integrations/jira/test-connection',
        });

        assert.equal(response.status, 502);
        assert.equal(response.body?.error?.code, 'JIRA_CONNECTION_ERROR');
      });
    });
  });

  it('returns 503 when Jira is not configured', async () => {
    await withJiraConfig({}, async () => {
      const response = await request({
        path: '/api/integrations/jira/test-connection',
      });

      assert.equal(response.status, 503);
      assert.equal(response.body?.error?.code, 'JIRA_NOT_CONFIGURED');
    });
  });

  it('does not log credentials on unexpected failures', async () => {
    const consoleError = mock.method(console, 'error', () => {});

    try {
      await withJiraConfig(ROUTE_CONFIG, async () => {
        await withJiraFetch(async () => jsonResponse(500, { error: 'boom' }), async () => {
          const response = await request({
            path: '/api/integrations/jira/test-connection',
          });

          assert.equal(response.status, 502);
          assert.equal(response.body?.error?.code, 'JIRA_API_ERROR');
        });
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

describe('GET /api/integrations/jira/projects', () => {
  it('returns paginated Jira projects on success', async () => {
    let callCount = 0;

    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async (url) => {
        callCount += 1;
        if (callCount === 1) {
          assert.match(
            String(url),
            /\/rest\/api\/3\/project\/search\?startAt=0&maxResults=50$/,
          );
          return jsonResponse(200, {
            isLast: false,
            total: 2,
            values: [{ id: '10001', key: 'PROJ', name: 'Internal Platform' }],
          });
        }
        assert.match(
          String(url),
          /\/rest\/api\/3\/project\/search\?startAt=1&maxResults=50$/,
        );
        return jsonResponse(200, {
          isLast: true,
          total: 2,
          values: [{ id: '10002', key: 'DEV', name: 'Development' }],
        });
      }, async () => {
        const response = await request({
          path: '/api/integrations/jira/projects',
        });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, {
          projects: [
            { id: '10001', key: 'PROJ', name: 'Internal Platform' },
            { id: '10002', key: 'DEV', name: 'Development' },
          ],
        });
      });
    });
  });

  it('returns an empty list when Jira returns no projects', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(200, { isLast: true, values: [] }), async () => {
        const response = await request({
          path: '/api/integrations/jira/projects',
        });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { projects: [] });
      });
    });
  });

  it('returns 401 when Jira authentication fails', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(401, { message: 'bad' }), async () => {
        const response = await request({
          path: '/api/integrations/jira/projects',
        });

        assert.equal(response.status, 401);
        assert.equal(response.body?.error?.code, 'JIRA_AUTH_ERROR');
      });
    });
  });

  it('returns 502 on unexpected Jira project payload', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(200, { unexpected: true }), async () => {
        const response = await request({
          path: '/api/integrations/jira/projects',
        });

        assert.equal(response.status, 502);
        assert.equal(response.body?.error?.code, 'JIRA_API_ERROR');
      });
    });
  });
});

describe('GET /api/integrations/jira/projects/:projectKey/issue-types', () => {
  it('returns creatable issue types for a project', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async (url) => {
        assert.match(
          String(url),
          /\/rest\/api\/3\/issue\/createmeta\/TJT\/issuetypes\?startAt=0&maxResults=50$/,
        );
        return jsonResponse(200, {
          total: 2,
          issueTypes: [
            {
              id: '10043',
              name: 'Task',
              description: 'A small piece of work.',
              subtask: false,
            },
            {
              id: '10042',
              name: 'Bug',
              description: 'A problem.',
              subtask: false,
            },
          ],
        });
      }, async () => {
        const response = await request({
          path: '/api/integrations/jira/projects/TJT/issue-types',
        });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, {
          issueTypes: [
            {
              id: '10043',
              name: 'Task',
              description: 'A small piece of work.',
              subtask: false,
            },
            {
              id: '10042',
              name: 'Bug',
              description: 'A problem.',
              subtask: false,
            },
          ],
        });
      });
    });
  });

  it('returns empty issueTypes when none are returned', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(200, { total: 0, issueTypes: [] }), async () => {
        const response = await request({
          path: '/api/integrations/jira/projects/TJT/issue-types',
        });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { issueTypes: [] });
      });
    });
  });

  it('returns 400 for an invalid project key', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      const response = await request({
        path: '/api/integrations/jira/projects/123-invalid!/issue-types',
      });

      assert.equal(response.status, 400);
      assert.equal(response.body?.error?.code, 'VALIDATION_ERROR');
    });
  });

  it('returns 404 when Jira project does not exist', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(404, { errorMessages: ['Not found'] }), async () => {
        const response = await request({
          path: '/api/integrations/jira/projects/UNKNOWN/issue-types',
        });

        assert.equal(response.status, 404);
        assert.equal(response.body?.error?.code, 'NOT_FOUND');
      });
    });
  });

  it('returns 502 on Jira API failure', async () => {
    await withJiraConfig(ROUTE_CONFIG, async () => {
      await withJiraFetch(async () => jsonResponse(500, { error: 'boom' }), async () => {
        const response = await request({
          path: '/api/integrations/jira/projects/TJT/issue-types',
        });

        assert.equal(response.status, 502);
        assert.equal(response.body?.error?.code, 'JIRA_API_ERROR');
      });
    });
  });
});
