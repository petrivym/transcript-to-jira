import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { env } from '../src/config/env.js';
import { request } from './helpers.js';
import {
  createRichAnalysis,
  withAnalyzePipelineMocks,
  withMockedClaudeParse,
} from './helpers/mock-anthropic.js';

const SAMPLE_TRANSCRIPT =
  'John: I will investigate the login issue by Friday. Alex: Agreed. SQL Server it is. Sarah: We still do not have access to the payment gateway sandbox. Mike: Who owns the migration runbook?';

describe('POST /api/meetings/analyze', () => {
  it('rejects a missing transcript with VALIDATION_ERROR', async () => {
    const calls = await withMockedClaudeParse(async () => {
      throw new Error('Claude should not be called for missing transcript');
    }, async () => {
      const response = await request({
        method: 'POST',
        path: '/api/meetings/analyze',
        body: {},
      });

      assert.equal(response.status, 400);
      assert.equal(response.body?.error?.code, 'VALIDATION_ERROR');
      assert.equal(typeof response.body?.error?.message, 'string');
      assert.match(response.body.error.message, /transcript/i);
      assert.deepEqual(Object.keys(response.body.error).sort(), [
        'code',
        'message',
      ]);
    });

    assert.equal(calls.length, 0);
  });

  it('rejects an empty transcript with VALIDATION_ERROR', async () => {
    const calls = await withMockedClaudeParse(async () => {
      throw new Error('Claude should not be called for empty transcript');
    }, async () => {
      const response = await request({
        method: 'POST',
        path: '/api/meetings/analyze',
        body: { transcript: '   ' },
      });

      assert.equal(response.status, 400);
      assert.deepEqual(Object.keys(response.body?.error ?? {}).sort(), [
        'code',
        'message',
      ]);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.match(response.body.error.message, /empty/i);
    });

    assert.equal(calls.length, 0);
  });

  it('returns a successful analysis response for a valid transcript', async () => {
    const richAnalysis = createRichAnalysis();
    let analysisTranscript = null;

    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: null },
        preValidationUsage: { input_tokens: 15, output_tokens: 5 },
        analysis: (params) => {
          analysisTranscript = params.messages?.[0]?.content;
          return {
            id: 'msg_test_mock',
            type: 'message',
            role: 'assistant',
            model: env.CLAUDE_MODEL,
            stop_reason: 'end_turn',
            stop_sequence: null,
            content: [],
            parsed_output: richAnalysis,
            usage: {
              input_tokens: 40,
              output_tokens: 20,
              cache_creation_input_tokens: 0,
              cache_read_input_tokens: 0,
            },
          };
        },
        analysisUsage: { input_tokens: 40, output_tokens: 20 },
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: SAMPLE_TRANSCRIPT },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body?.success, true);

        const data = response.body.data;
        assert.equal(data.transcript, SAMPLE_TRANSCRIPT);
        assert.equal(data.source, 'text');
        assert.equal(data.characterCount, SAMPLE_TRANSCRIPT.length);

        assert.ok(Array.isArray(data.analysis.actions));
        assert.ok(Array.isArray(data.analysis.decisions));
        assert.ok(Array.isArray(data.analysis.risks));
        assert.ok(Array.isArray(data.analysis.openQuestions));

        assert.equal(data.analysis.actions[0].id, 'action-1');
        assert.equal(data.analysis.decisions[0].id, 'decision-1');
        assert.equal(data.analysis.risks[0].id, 'risk-1');
        assert.equal(data.analysis.openQuestions[0].id, 'question-1');

        assert.equal(
          data.analysis.risks[0].mitigation,
          'Escalate to vendor support.',
        );
        assert.equal(data.analysis.risks[0].ownerName, 'Sarah');
        assert.equal(data.analysis.openQuestions[0].ownerName, 'Mike');
        assert.deepEqual(data.analysis.risks[0].relatedActionIds, ['action-1']);
        assert.deepEqual(data.analysis.decisions[0].relatedActionIds, []);

        assert.equal(typeof data.validation?.isValid, 'boolean');
        assert.ok(Array.isArray(data.validation.errors));
        assert.ok(Array.isArray(data.validation.warnings));

        assert.equal(data.preValidation.status, 'valid');
        assert.equal(data.usage.model, env.CLAUDE_MODEL);
        assert.equal(data.usage.inputTokens, 55);
        assert.equal(data.usage.outputTokens, 25);
        assert.equal(data.usageBreakdown.preValidation.inputTokens, 15);
        assert.equal(data.usageBreakdown.analysis.inputTokens, 40);

        assert.equal(data.cost.currency, 'USD');
        assert.equal(typeof data.cost.isEstimated, 'boolean');
        assert.ok(
          data.cost.amount === null || typeof data.cost.amount === 'number',
        );
      },
    );

    assert.equal(calls.length, 2);
    assert.equal(analysisTranscript, SAMPLE_TRANSCRIPT);
  });
});
