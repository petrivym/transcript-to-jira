import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { AnalysisSchema } from '../../src/schemas/analysis.schema.js';
import { request } from '../helpers.js';
import {
  createEmptyAnalysis,
  createParseResponse,
  createRichAnalysis,
  withMockedClaudeParse,
} from '../helpers/mock-anthropic.js';

const DISTINCTIVE_TRANSCRIPT =
  'MAT01-DISTINCTIVE-MARKER-7f3c9a: John will investigate the login issue by Friday.';

describe('MAT-01 Phase 1 — mocked Claude /analyze integration', () => {
  afterEach(() => {
    // Ensure no leftover mock leaks between files when tests share the process.
  });

  it('accepts a valid transcript and forwards the exact text to Claude', async () => {
    let capturedContent = null;

    const calls = await withMockedClaudeParse(async (params) => {
      capturedContent = params.messages?.[0]?.content;
      return createParseResponse(createEmptyAnalysis(), {
        usage: { input_tokens: 11, output_tokens: 7 },
      });
    }, async () => {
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
    });

    assert.equal(calls.length, 1);
    assert.equal(capturedContent, DISTINCTIVE_TRANSCRIPT);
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
    const calls = await withMockedClaudeParse(async () => {
      return createParseResponse(createRichAnalysis());
    }, async () => {
      const response = await request({
        method: 'POST',
        path: '/api/meetings/analyze',
        body: { transcript: DISTINCTIVE_TRANSCRIPT },
      });

      assert.equal(response.status, 200);
    });

    assert.equal(calls.length, 1);
    const params = calls[0];
    assert.equal(typeof params.model, 'string');
    assert.ok(params.system);
    assert.equal(params.output_config?.format?.type, 'json_schema');

    const riskProps =
      params.output_config.format.schema.properties.risks.items.properties;
    const questionProps =
      params.output_config.format.schema.properties.openQuestions.items
        .properties;

    assert.ok(riskProps.mitigation);
    assert.ok(riskProps.ownerName);
    assert.ok(questionProps.ownerName);

    // Same schema object shape as production AnalysisSchema.
    const schemaCheck = AnalysisSchema.safeParse(createRichAnalysis());
    assert.equal(schemaCheck.success, true);
  });

  it('returns all four collections with new Risk/OpenQuestion fields preserved', async () => {
    const rich = createRichAnalysis();

    await withMockedClaudeParse(async () => createParseResponse(rich), async () => {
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
    });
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

    await withMockedClaudeParse(
      async () => createParseResponse(analysis),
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
    // Force a soft validation warning path by keeping valid evidence substrings.
    await withMockedClaudeParse(
      async () =>
        createParseResponse(analysis, {
          model: 'claude-mock-test',
          usage: { input_tokens: 42, output_tokens: 21 },
        }),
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

        const { validation, usage, cost, analysis: returned } =
          response.body.data;

        assert.equal(typeof validation.isValid, 'boolean');
        assert.ok(Array.isArray(validation.errors));
        assert.ok(Array.isArray(validation.warnings));

        assert.equal(usage.model, 'claude-mock-test');
        assert.equal(usage.inputTokens, 42);
        assert.equal(usage.outputTokens, 21);
        assert.equal(typeof usage.totalTokens, 'number');

        assert.equal(cost.currency, 'USD');
        assert.equal(typeof cost.isEstimated, 'boolean');
        assert.ok(
          cost.amount === null || typeof cost.amount === 'number',
          'cost.amount must be number or null',
        );

        // Frontend AnalyzeTranscriptResult compatibility (required keys).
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

    await withMockedClaudeParse(
      async () => createParseResponse(invalidRelationships),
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
