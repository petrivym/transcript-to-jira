import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { env } from '../../src/config/env.js';
import { AnalysisSchema } from '../../src/schemas/analysis.schema.js';
import { request } from '../helpers.js';
import {
  createEmptyAnalysis,
  createParseResponse,
  createRichAnalysis,
  withAnalyzePipelineMocks,
  withMockedClaudeParse,
} from '../helpers/mock-anthropic.js';

const DISTINCTIVE_TRANSCRIPT =
  'MAT01-DISTINCTIVE-MARKER-7f3c9a: John will investigate the login issue by Friday.';

describe('MAT-01 Phase 1 — mocked Claude /analyze integration', () => {
  it('accepts a valid transcript and forwards the exact text to Claude', async () => {
    let analysisContent = null;
    let preValidationContent = null;

    const calls = await withAnalyzePipelineMocks(
      {
        preValidation: (params) => {
          preValidationContent = params.messages?.[0]?.content;
          return {
            id: 'msg_prevalidation_mock',
            type: 'message',
            role: 'assistant',
            model: env.CLAUDE_PREVALIDATION_MODEL,
            stop_reason: 'end_turn',
            parsed_output: { status: 'valid', reason: null },
            usage: { input_tokens: 5, output_tokens: 2 },
          };
        },
        analysis: (params) => {
          analysisContent = params.messages?.[0]?.content;
          return createParseResponse(createEmptyAnalysis(), {
            usage: { input_tokens: 11, output_tokens: 7 },
          });
        },
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: DISTINCTIVE_TRANSCRIPT },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body?.success, true);
        assert.equal(response.body?.data?.transcript, DISTINCTIVE_TRANSCRIPT);
        assert.equal(response.body?.data?.source, 'text');
        assert.equal(
          response.body?.data?.characterCount,
          DISTINCTIVE_TRANSCRIPT.length,
        );
      },
    );

    assert.equal(calls.length, 2);
    assert.equal(preValidationContent, DISTINCTIVE_TRANSCRIPT);
    assert.equal(analysisContent, DISTINCTIVE_TRANSCRIPT);
  });

  it('rejects empty transcript before calling Claude', async () => {
    const calls = await withMockedClaudeParse(async () => {
      throw new Error('Claude should not be called for empty transcript');
    }, async () => {
      const response = await request({
        method: 'POST',
        path: '/api/meetings/analyze',
        body: { transcript: '   ' },
      });

      assert.equal(response.status, 400);
      assert.equal(response.body?.error?.code, 'VALIDATION_ERROR');
    });

    assert.equal(calls.length, 0);
  });

  it('rejects missing transcript before calling Claude', async () => {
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
    });

    assert.equal(calls.length, 0);
  });

  it('uses messages.parse with zodOutputFormat(AnalysisSchema) including new fields', async () => {
    const calls = await withAnalyzePipelineMocks(
      {
        analysis: createRichAnalysis(),
      },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: DISTINCTIVE_TRANSCRIPT },
        });

        assert.equal(response.status, 200);
      },
    );

    assert.equal(calls.length, 2);
    const analysisCall = calls.find(
      (call) =>
        call.thinking?.type === 'adaptive' ||
        call.output_config?.effort != null,
    );
    assert.ok(analysisCall);
    assert.ok(analysisCall.system);
    assert.equal(analysisCall.output_config?.format?.type, 'json_schema');

    const riskProps =
      analysisCall.output_config.format.schema.properties.risks.items
        .properties;
    const questionProps =
      analysisCall.output_config.format.schema.properties.openQuestions.items
        .properties;

    assert.ok(riskProps.mitigation);
    assert.ok(riskProps.ownerName);
    assert.ok(questionProps.ownerName);

    const schemaCheck = AnalysisSchema.safeParse(createRichAnalysis());
    assert.equal(schemaCheck.success, true);
  });

  it('returns all four collections with new Risk/OpenQuestion fields preserved', async () => {
    const rich = createRichAnalysis();

    await withAnalyzePipelineMocks(
      { analysis: rich },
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
        assert.equal(response.body?.success, true);

        const analysis = response.body.data.analysis;
        assert.ok(Array.isArray(analysis.actions));
        assert.ok(Array.isArray(analysis.decisions));
        assert.ok(Array.isArray(analysis.risks));
        assert.ok(Array.isArray(analysis.openQuestions));

        assert.equal(analysis.actions[0].id, 'action-1');
        assert.equal(analysis.decisions[0].id, 'decision-1');
        assert.equal(analysis.risks[0].id, 'risk-1');
        assert.equal(analysis.openQuestions[0].id, 'question-1');

        assert.equal(analysis.risks[0].mitigation, 'Escalate to vendor support.');
        assert.equal(analysis.risks[0].ownerName, 'Sarah');
        assert.equal(analysis.openQuestions[0].ownerName, 'Mike');
        assert.deepEqual(analysis.risks[0].relatedActionIds, ['action-1']);
        assert.deepEqual(analysis.decisions[0].relatedActionIds, []);
      },
    );
  });

  it('accepts nullable fields and empty arrays from structured output', async () => {
    const analysis = {
      actions: [
        {
          id: 'action-nulls',
          summary: 'Unassigned follow-up',
          description: 'Someone should follow up.',
          ownerName: null,
          dueDateText: null,
          priority: null,
          status: 'candidate',
          missingInformation: ['owner', 'deadline'],
      acceptanceCriteria: [],
          evidence: { quote: 'Someone should follow up.' },
        },
      ],
      decisions: [],
      risks: [
        {
          id: 'risk-nulls',
          description: 'Possible delay',
          impact: null,
          mitigation: null,
          ownerName: null,
          relatedActionIds: [],
          evidence: { quote: 'Possible delay' },
        },
      ],
      openQuestions: [
        {
          id: 'question-nulls',
          question: 'What is the launch date?',
          context: null,
          relatedActionSummary: null,
          ownerName: null,
          relatedActionIds: [],
          evidence: { quote: 'What is the launch date?' },
        },
      ],
    };

    await withAnalyzePipelineMocks(
      { analysis },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript:
              'Someone should follow up. Possible delay. What is the launch date?',
          },
        });

        assert.equal(response.status, 200);
        const data = response.body.data.analysis;
        assert.equal(data.actions[0].ownerName, null);
        assert.equal(data.actions[0].dueDateText, null);
        assert.equal(data.risks[0].mitigation, null);
        assert.equal(data.risks[0].ownerName, null);
        assert.equal(data.openQuestions[0].ownerName, null);
        assert.deepEqual(data.decisions, []);
      },
    );
  });

  it('returns validation findings, usage, and cost in the API contract', async () => {
    const analysis = createRichAnalysis();

    await withAnalyzePipelineMocks(
      {
        preValidationUsage: { input_tokens: 8, output_tokens: 4 },
        analysis,
        analysisModel: 'claude-mock-test',
        analysisUsage: { input_tokens: 42, output_tokens: 21 },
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
        assert.equal(response.body.success, true);

        const { validation, usage, cost, analysis: returned, usageBreakdown } =
          response.body.data;

        assert.equal(typeof validation.isValid, 'boolean');
        assert.ok(Array.isArray(validation.errors));
        assert.ok(Array.isArray(validation.warnings));

        assert.equal(usage.model, 'claude-mock-test');
        assert.equal(usage.inputTokens, 50);
        assert.equal(usage.outputTokens, 25);
        assert.equal(usageBreakdown.preValidation.inputTokens, 8);
        assert.equal(usageBreakdown.analysis.inputTokens, 42);

        assert.equal(cost.currency, 'USD');
        assert.equal(typeof cost.isEstimated, 'boolean');
        assert.ok(
          cost.amount === null || typeof cost.amount === 'number',
          'cost.amount must be number or null',
        );

        assert.deepEqual(
          Object.keys(returned).sort(),
          ['actions', 'decisions', 'openQuestions', 'risks'].sort(),
        );
      },
    );
  });

  it('surfaces Business Validator hard errors without fabricating success analysis fields', async () => {
    const invalidRelationships = {
      actions: [
        {
          id: 'action-1',
          summary: 'Do work',
          description: 'Do work',
          ownerName: 'John',
          dueDateText: null,
          priority: null,
          status: 'confirmed',
          missingInformation: [],
      acceptanceCriteria: [],
          evidence: { quote: 'John will do the work' },
        },
      ],
      decisions: [
        {
          id: 'decision-1',
          summary: 'Decide something',
          description: 'Decide something',
          context: null,
          relatedActionIds: ['missing-action'],
          evidence: { quote: 'Decide something' },
        },
      ],
      risks: [],
      openQuestions: [],
    };

    await withAnalyzePipelineMocks(
      { analysis: invalidRelationships },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: {
            transcript: 'John will do the work. Decide something',
          },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.validation.isValid, false);
        assert.ok(response.body.data.validation.errors.length > 0);
        assert.ok(Array.isArray(response.body.data.analysis.actions));
        assert.ok(Array.isArray(response.body.data.analysis.decisions));
      },
    );
  });
});
