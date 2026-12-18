import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AuthenticationError } from '@anthropic-ai/sdk';

import { env } from '../../src/config/env.js';
import { request } from '../helpers.js';
import {
  createEmptyAnalysis,
  createRichAnalysis,
  withAnalyzeMocks,
  withMockedClaudeParse,
} from '../helpers/mock-anthropic.js';

const analyze = (transcript) =>
  request({
    method: 'POST',
    path: '/api/meetings/analyze',
    body: { transcript },
  });

const MEETING =
  'John: I will investigate the login issue by Friday. Alex: Agreed. SQL Server it is. Sarah: We still do not have access to the payment gateway sandbox. Mike: Who owns the migration runbook?';

describe('Single-agent input validation (analysis output)', () => {
  describe('invalid input', () => {
    for (const [label, transcript, reason] of [
      ['random Ukrainian characters', 'смсчмчсмсчм', 'Random characters'],
      ['keyboard noise', 'asdfghjkl', 'Keyboard noise'],
      ['repeated meaningless text', 'la la la la la la la la', 'Repeated syllables'],
    ]) {
      it(`rejects ${label} with the model's reason and a single Claude call`, async () => {
        const calls = await withAnalyzeMocks(
          {
            inputValidation: { status: 'invalid', reason },
            analysis: createEmptyAnalysis(),
            analysisUsage: { input_tokens: 9, output_tokens: 3 },
          },
          async () => {
            const response = await analyze(transcript);

            assert.equal(response.status, 422);
            assert.equal(
              response.body.error.code,
              'TRANSCRIPT_NOT_CONVERSATION',
            );
            assert.match(response.body.error.message, /valid conversation/i);
            assert.deepEqual(response.body.inputValidation, {
              status: 'invalid',
              reason,
            });
            assert.equal(response.body.usage.model, env.CLAUDE_MODEL);
            assert.equal(response.body.usage.inputTokens, 9);
            assert.equal(response.body.usageBreakdown, undefined);
            assert.equal(response.body.modelInfo.analysis.status, 'completed');
            assert.equal(response.body.modelInfo.preValidation, undefined);
            assert.equal(response.body.success, undefined);
            assert.equal(response.body.data, undefined);
            assert.deepEqual(response.body.analysis, {
              actions: [],
              decisions: [],
              risks: [],
              openQuestions: [],
            });
          },
        );

        assert.equal(calls.length, 1);
        assert.equal(calls[0].model, env.CLAUDE_MODEL);
      });
    }

    it('never exposes outcomes the model returned for invalid input', async () => {
      await withAnalyzeMocks(
        {
          inputValidation: { status: 'invalid', reason: 'Not a conversation' },
          analysis: createRichAnalysis(),
        },
        async () => {
          const response = await analyze('qwerty qwerty qwerty');

          assert.equal(response.status, 422);
          assert.equal(response.body.data, undefined);
          assert.deepEqual(response.body.analysis, {
            actions: [],
            decisions: [],
            risks: [],
            openQuestions: [],
          });
        },
      );
    });
  });

  describe('valid input', () => {
    it('returns inputValidation and outcomes for a multi-participant meeting', async () => {
      const calls = await withAnalyzeMocks(
        { analysis: createRichAnalysis() },
        async () => {
          const response = await analyze(MEETING);

          assert.equal(response.status, 200);
          assert.deepEqual(response.body.data.inputValidation, {
            status: 'valid',
            reason: null,
          });
          assert.equal(response.body.data.analysis.inputValidation, undefined);
          assert.equal(response.body.data.preValidation, undefined);
          assert.ok(response.body.data.analysis.actions.length > 0);
          assert.equal(response.body.data.modelInfo.preValidation, undefined);
        },
      );

      assert.equal(calls.length, 1);
    });

    it('accepts greetings-only conversation with empty collections', async () => {
      await withAnalyzeMocks(
        {
          inputValidation: { status: 'valid', reason: 'Greeting dialogue' },
          analysis: createEmptyAnalysis(),
        },
        async () => {
          const response = await analyze(
            'Hi everyone. Hello! How are you today? Good, thanks.',
          );

          assert.equal(response.status, 200);
          assert.equal(response.body.data.inputValidation.status, 'valid');
          assert.deepEqual(response.body.data.analysis.actions, []);
          assert.deepEqual(response.body.data.analysis.decisions, []);
          assert.deepEqual(response.body.data.analysis.risks, []);
          assert.deepEqual(response.body.data.analysis.openQuestions, []);
        },
      );
    });

    it('accepts a Ukrainian transcript', async () => {
      await withAnalyzeMocks(
        { analysis: createEmptyAnalysis() },
        async () => {
          const response = await analyze(
            'Олена: Привіт. Чи можемо завтра обговорити реліз?\nІгор: Так, давай о десятій.',
          );

          assert.equal(response.status, 200);
          assert.equal(response.body.data.inputValidation.status, 'valid');
        },
      );
    });

    it('sends uploaded .txt content to the same single call', async () => {
      const transcript =
        'Nina: Shall we start?\nOmar: Yes, let’s go through the agenda.';
      const formData = new FormData();
      formData.append(
        'file',
        new Blob([transcript], { type: 'text/plain' }),
        'meeting.txt',
      );

      const calls = await withAnalyzeMocks(
        { analysis: createEmptyAnalysis() },
        async () => {
          const response = await request({
            method: 'POST',
            path: '/api/meetings/analyze',
            formData,
          });

          assert.equal(response.status, 200);
          assert.equal(response.body.data.source, 'file');
          assert.equal(response.body.data.inputValidation.status, 'valid');
        },
      );

      assert.equal(calls.length, 1);
      assert.equal(calls[0].messages[0].content, transcript);
    });
  });

  describe('uncertain input', () => {
    it('continues with the analysis and reports the uncertainty reason', async () => {
      const calls = await withAnalyzeMocks(
        {
          inputValidation: {
            status: 'uncertain',
            reason: 'Insufficient context',
          },
          analysis: createEmptyAnalysis(),
        },
        async () => {
          const response = await analyze('Maybe later.');

          assert.equal(response.status, 200);
          assert.deepEqual(response.body.data.inputValidation, {
            status: 'uncertain',
            reason: 'Insufficient context',
          });
        },
      );

      assert.equal(calls.length, 1);
    });
  });

  describe('single agent', () => {
    it('sends the main analysis prompt that contains the input validation rules', async () => {
      const calls = await withAnalyzeMocks(
        { analysis: createEmptyAnalysis() },
        async () => {
          await analyze(MEETING);
        },
      );

      assert.equal(calls.length, 1);
      assert.match(calls[0].system, /<input_validation_rules>/);
      assert.equal(calls[0].model, env.CLAUDE_MODEL);
      assert.equal(calls[0].thinking?.type, 'adaptive');
    });

    it('requires inputValidation in the structured output schema', async () => {
      const calls = await withAnalyzeMocks(
        { analysis: createEmptyAnalysis() },
        async () => {
          await analyze(MEETING);
        },
      );

      const schema = calls[0].output_config.format.schema;
      assert.ok(schema.required.includes('inputValidation'));
      assert.deepEqual(
        schema.properties.inputValidation.properties.status.enum.sort(),
        ['invalid', 'uncertain', 'valid'],
      );
    });

    it('maps a Claude service failure without any outcomes', async () => {
      const calls = await withAnalyzeMocks(
        {
          analysis: new AuthenticationError(
            401,
            undefined,
            'bad key',
            new Headers(),
          ),
        },
        async () => {
          const response = await analyze(MEETING);

          assert.equal(response.status, 500);
          assert.equal(response.body.error.code, 'CLAUDE_AUTH_ERROR');
          assert.equal(response.body.data, undefined);
          assert.equal(response.body.modelInfo.analysis.status, 'failed');
        },
      );

      assert.equal(calls.length, 1);
    });
  });

  describe('deterministic validation stays outside the AI agent', () => {
    const expectNoClaudeCall = async (run) => {
      const calls = await withMockedClaudeParse(async () => {
        throw new Error('Claude must not be called for deterministic errors');
      }, run);
      assert.equal(calls.length, 0);
    };

    it('rejects an empty transcript', async () => {
      await expectNoClaudeCall(async () => {
        const response = await analyze('   ');
        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, 'VALIDATION_ERROR');
        assert.equal(response.body.inputValidation, undefined);
      });
    });

    it('rejects a transcript over the character limit', async () => {
      await expectNoClaudeCall(async () => {
        const response = await analyze('a'.repeat(env.TRANSCRIPT_MAX_CHARACTERS + 1));
        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      });
    });

    it('rejects a non-.txt file', async () => {
      await expectNoClaudeCall(async () => {
        const formData = new FormData();
        formData.append(
          'file',
          new Blob(['John: hi'], { type: 'application/pdf' }),
          'meeting.pdf',
        );
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          formData,
        });
        assert.equal(response.status, 415);
        assert.equal(response.body.error.code, 'UNSUPPORTED_MEDIA_TYPE');
      });
    });

    it('rejects a file over the size limit', async () => {
      await expectNoClaudeCall(async () => {
        const formData = new FormData();
        formData.append(
          'file',
          new Blob(['a'.repeat(env.TRANSCRIPT_MAX_FILE_SIZE_BYTES + 1)], {
            type: 'text/plain',
          }),
          'meeting.txt',
        );
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          formData,
        });
        assert.equal(response.status, 413);
        assert.equal(response.body.error.code, 'PAYLOAD_TOO_LARGE');
      });
    });

    it('rejects a file that is not valid UTF-8 text (extraction error)', async () => {
      await expectNoClaudeCall(async () => {
        const formData = new FormData();
        formData.append(
          'file',
          new Blob([new Uint8Array([0xff, 0xfe, 0xfa, 0xc3])], {
            type: 'text/plain',
          }),
          'meeting.txt',
        );
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          formData,
        });
        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      });
    });
  });
});