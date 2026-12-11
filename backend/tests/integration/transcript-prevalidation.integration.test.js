import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AuthenticationError } from '@anthropic-ai/sdk';

import { env } from '../../src/config/env.js';
import { request } from '../helpers.js';
import {
  createEmptyAnalysis,
  createRichAnalysis,
  withAnalyzePipelineMocks,
} from '../helpers/mock-anthropic.js';

describe('Transcript pre-validation pipeline', () => {
  it('rejects random Ukrainian characters as invalid without calling Sonnet', async () => {
    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: {
          status: 'invalid',
          reason: 'Random characters without conversational meaning',
        },
        preValidationUsage: { input_tokens: 9, output_tokens: 3 },
        analysis: () => {
          throw new Error('Sonnet must not be called');
        },
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: 'смсчмчсмсчм' },
        });

        assert.equal(response.status, 422);
        assert.equal(response.body.error.code, 'TRANSCRIPT_NOT_CONVERSATION');
        assert.match(response.body.error.message, /valid conversation/i);
        assert.equal(response.body.usage.model, env.CLAUDE_PREVALIDATION_MODEL);
        assert.equal(response.body.usage.inputTokens, 9);
        assert.equal(response.body.preValidation.status, 'invalid');
        assert.equal(response.body.success, undefined);
        assert.equal(response.body.data?.analysis, undefined);
      },
    );

    assert.equal(calls.length, 1);
    assert.equal(calls[0].model, env.CLAUDE_PREVALIDATION_MODEL);
  });

  it('rejects random keyboard characters as invalid', async () => {
    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'invalid', reason: 'Keyboard noise' },
        analysis: () => {
          throw new Error('Sonnet must not be called');
        },
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: 'asdfghjkl' },
        });

        assert.equal(response.status, 422);
        assert.equal(response.body.error.code, 'TRANSCRIPT_NOT_CONVERSATION');
      },
    );

    assert.equal(calls.length, 1);
  });

  it('rejects repeated meaningless text as invalid', async () => {
    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: {
          status: 'invalid',
          reason: 'Repeated meaningless syllables',
        },
        analysis: () => {
          throw new Error('Sonnet must not be called');
        },
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: 'la la la la la la la la' },
        });

        assert.equal(response.status, 422);
        assert.equal(response.body.error.code, 'TRANSCRIPT_NOT_CONVERSATION');
      },
    );

    assert.equal(calls.length, 1);
  });

  it('accepts a valid multi-participant meeting and continues to analysis', async () => {
    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: null },
        analysis: createRichAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript:
              'John: I will investigate the login issue by Friday. Alex: Agreed. SQL Server it is. Sarah: We still do not have access to the payment gateway sandbox. Mike: Who owns the migration runbook?',
          },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.preValidation.status, 'valid');
        assert.ok(response.body.data.analysis.actions.length > 0);
      },
    );

    assert.equal(calls.length, 2);
  });

  it('accepts greetings-only conversation as valid', async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: 'Greeting dialogue' },
        analysis: createEmptyAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript: 'Hi everyone. Hello! How are you today? Good, thanks.',
          },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.preValidation.status, 'valid');
      },
    );
  });

  it('accepts coherent conversation without action items and returns empty collections', async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: null },
        analysis: createEmptyAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript:
              'Alex: The weather was nice this weekend.\nSam: Yes, I went for a walk in the park.',
          },
        });

        assert.equal(response.status, 200);
        assert.deepEqual(response.body.data.analysis.actions, []);
        assert.deepEqual(response.body.data.analysis.decisions, []);
        assert.deepEqual(response.body.data.analysis.risks, []);
        assert.deepEqual(response.body.data.analysis.openQuestions, []);
      },
    );
  });

  it('does not automatically reject a short plausible fragment (valid or uncertain)', async () => {
    for (const status of ['valid', 'uncertain']) {
      const calls = await withAnalyzePipelineMocks(
        {
          preValidation: { status, reason: null },
          analysis: createEmptyAnalysis(),
        },
        async () => {
          const response = await request({
            method: 'POST',
            path: '/api/meetings/analyze',
            body: { transcript: 'We should sync tomorrow morning.' },
          });

          assert.equal(response.status, 200);
          assert.ok(['valid', 'uncertain'].includes(response.body.data.preValidation.status));
          assert.notEqual(response.body.data.preValidation.status, 'invalid');
        },
      );

      assert.equal(calls.length, 2);
    }
  });

  it('accepts a Ukrainian transcript as valid', async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: null },
        analysis: createEmptyAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript:
              'Олена: Привіт. Чи можемо завтра обговорити реліз?\nІгор: Так, давай о десятій.',
          },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.preValidation.status, 'valid');
      },
    );
  });

  it('accepts an English transcript as valid', async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: null },
        analysis: createEmptyAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript:
              'Maya: Can we review the draft this afternoon?\nLeo: Sure, I am free after three.',
          },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.preValidation.status, 'valid');
      },
    );
  });

  it('continues to main analysis when pre-validation is uncertain', async () => {
    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: {
          status: 'uncertain',
          reason: 'Insufficient context',
        },
        analysis: createEmptyAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: 'Maybe later.' },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.preValidation.status, 'uncertain');
      },
    );

    assert.equal(calls.length, 2);
    assert.equal(calls[1].model, env.CLAUDE_MODEL);
  });

  it('does not call Sonnet when pre-validation fails with a service error', async () => {
    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: new AuthenticationError(
          401,
          undefined,
          'bad key',
          new Headers(),
        ),
        analysis: () => {
          throw new Error('Sonnet must not be called');
        },
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript: 'John: I will investigate the login issue by Friday.',
          },
        });

        assert.equal(response.status, 500);
        assert.equal(response.body.error.code, 'CLAUDE_AUTH_ERROR');
        assert.equal(response.body.data?.analysis, undefined);
      },
    );

    assert.equal(calls.length, 1);
    assert.equal(calls[0].model, env.CLAUDE_PREVALIDATION_MODEL);
  });

  it('runs pre-validation for uploaded .txt files', async () => {
    const transcript =
      'Nina: Shall we start?\nOmar: Yes, let’s go through the agenda.';
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([transcript], { type: 'text/plain' }),
      'meeting.txt',
    );

    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: null },
        analysis: createEmptyAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          formData,
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.source, 'file');
        assert.equal(response.body.data.transcript, transcript);
        assert.equal(response.body.data.preValidation.status, 'valid');
      },
    );

    assert.equal(calls.length, 2);
    assert.equal(calls[0].messages[0].content, transcript);
  });

  it('combines Haiku and Sonnet usage and cost on success', async () => {
    await withAnalyzePipelineMocks(
      {
        preValidation: { status: 'valid', reason: null },
        preValidationUsage: { input_tokens: 10, output_tokens: 5 },
        analysis: createEmptyAnalysis(),
        analysisUsage: { input_tokens: 100, output_tokens: 50 },
        analysisModel: env.CLAUDE_MODEL,
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript: 'Pat: Hello.\nQuinn: Hi, ready when you are.',
          },
        });

        assert.equal(response.status, 200);
        const { usage, cost, usageBreakdown, costBreakdown } =
          response.body.data;

        assert.equal(usage.inputTokens, 110);
        assert.equal(usage.outputTokens, 55);
        assert.equal(usage.totalTokens, 165);
        assert.equal(usage.model, env.CLAUDE_MODEL);
        assert.equal(usageBreakdown.preValidation.inputTokens, 10);
        assert.equal(usageBreakdown.analysis.inputTokens, 100);
        assert.equal(costBreakdown.preValidation.currency, 'USD');
        assert.equal(costBreakdown.analysis.currency, 'USD');
        assert.equal(cost.currency, 'USD');

        if (
          costBreakdown.preValidation.amount != null &&
          costBreakdown.analysis.amount != null
        ) {
          assert.equal(
            cost.amount,
            Number(
              (
                costBreakdown.preValidation.amount +
                costBreakdown.analysis.amount
              ).toFixed(6),
            ),
          );
        }
      },
    );
  });
});
