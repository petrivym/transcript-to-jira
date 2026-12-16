import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { env } from '../../src/config/env.js';
import { AppError } from '../../src/errors/app-error.js';
import { prevalidateTranscriptWithClaude } from '../../src/services/transcript-prevalidation.service.js';
import {
  createPrevalidationParseResponse,
  withMockedClaudeParse,
} from '../helpers/mock-anthropic.js';

describe('prevalidateTranscriptWithClaude', () => {
  it('returns valid status with usage and cost', async () => {
    await withMockedClaudeParse(async (params) => {
      assert.equal(params.model, env.CLAUDE_PREVALIDATION_MODEL);
      assert.equal(params.messages[0].content, 'Hello there.');
      assert.equal(params.output_config.format.type, 'json_schema');
      return createPrevalidationParseResponse(
        { status: 'valid', reason: null },
        { usage: { input_tokens: 12, output_tokens: 4 } },
      );
    }, async () => {
      const result = await prevalidateTranscriptWithClaude('Hello there.');
      assert.equal(result.status, 'valid');
      assert.equal(result.reason, null);
      assert.equal(result.usage.model, env.CLAUDE_PREVALIDATION_MODEL);
      assert.equal(result.usage.inputTokens, 12);
      assert.equal(result.usage.outputTokens, 4);
      assert.equal(result.cost.currency, 'USD');
    });
  });

  it('returns invalid and uncertain statuses from structured output', async () => {
    await withMockedClaudeParse(
      async () =>
        createPrevalidationParseResponse({
          status: 'invalid',
          reason: 'Random keyboard noise',
        }),
      async () => {
        const result = await prevalidateTranscriptWithClaude('asdfghjkl');
        assert.equal(result.status, 'invalid');
        assert.match(result.reason ?? '', /noise|keyboard|random/i);
      },
    );

    await withMockedClaudeParse(
      async () =>
        createPrevalidationParseResponse({
          status: 'uncertain',
          reason: 'Too little context',
        }),
      async () => {
        const result = await prevalidateTranscriptWithClaude('ok');
        assert.equal(result.status, 'uncertain');
      },
    );
  });

  it('maps parse failures through mapAnthropicError', async () => {
    await withMockedClaudeParse(async () => {
      return {
        stop_reason: 'end_turn',
        model: env.CLAUDE_PREVALIDATION_MODEL,
        parsed_output: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      };
    }, async () => {
      await assert.rejects(
        () => prevalidateTranscriptWithClaude('Hello'),
        (error) => {
          assert.ok(error instanceof AppError);
          assert.equal(error.code, 'CLAUDE_PARSE_ERROR');
          assert.equal(error.details.usage.inputTokens, 1);
          assert.equal(error.details.usage.outputTokens, 1);
          return true;
        },
      );
    });
  });
});
