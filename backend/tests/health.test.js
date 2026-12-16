import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { request } from './helpers.js';

describe('GET /api/health', () => {
  it('returns status ok', async () => {
    const response = await request({ path: '/api/health' });

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { status: 'ok' });
  });
});
