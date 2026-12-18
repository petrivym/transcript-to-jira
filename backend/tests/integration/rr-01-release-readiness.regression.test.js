import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { request } from '../helpers.js';
import { withAnalyzeMocks } from '../helpers/mock-anthropic.js';
import { evaluateScenario } from '../evaluation/scoring.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(
  readFileSync(
    join(
      __dirname,
      '../fixtures/analyzer-regression/RR-01-release-readiness-review.json',
    ),
    'utf8',
  ),
);

const buildReviewedAnalysis = () => ({
  actions: [
    {
      id: 'action-1',
      summary: 'Investigate backend retries and idempotency',
      description:
        'Investigate backend retries and idempotency related to duplicate notifications.',
      ownerName: 'Maria',
      dueDateText: 'Thursday',
      priority: null,
      status: 'confirmed',
      missingInformation: [],
      acceptanceCriteria: [],
      evidence: {
        quote:
          "Maria: Users are still reporting duplicate notifications. I'll investigate backend retries and idempotency by Thursday.",
      },
    },
    {
      id: 'action-2',
      summary: 'Send example payload when reproducible',
      description:
        'Send the example payload if a reproducible case is found.',
      ownerName: 'Maria',
      dueDateText: null,
      priority: null,
      status: 'confirmed',
      missingInformation: [],
      acceptanceCriteria: [],
      evidence: {
        quote:
          "Maria: I'll send you the payload if I find a reproducible case.",
      },
    },
    {
      id: 'action-3',
      summary: 'Add duplicate event delivery test',
      description:
        'Add a duplicate event delivery test once an example payload or clear expected behavior is available from Maria.',
      ownerName: 'Ihor',
      dueDateText: null,
      priority: null,
      status: 'confirmed',
      missingInformation: [
        'Example payload or clear expected behavior from Maria',
      ],
      acceptanceCriteria: [],
      evidence: {
        quote:
          'Ihor: Once we have an example payload or clear expected behavior from Maria, I can add a duplicate event delivery test.',
      },
    },
    {
      id: 'action-4',
      summary: 'Continue Android regression',
      description: 'Continue Android regression testing.',
      ownerName: 'Ihor',
      dueDateText: null,
      priority: null,
      status: 'confirmed',
      missingInformation: ['Stable Android build'],
      acceptanceCriteria: [],
      evidence: {
        quote:
          'Ihor: I also need to continue Android regression, but that depends on receiving a stable Android build.',
      },
    },
    {
      id: 'action-5',
      summary: 'Investigate CI runner failures',
      description: 'Investigate the CI runner failures from this morning.',
      ownerName: 'Nazar',
      dueDateText: null,
      priority: null,
      status: 'confirmed',
      missingInformation: [],
      acceptanceCriteria: [],
      evidence: {
        quote:
          "Nazar: CI runners failed twice this morning. I'll investigate the CI runner failures.",
      },
    },
    {
      id: 'action-6',
      summary: 'Post Support channel message',
      description: 'Post a short message in the support channel.',
      ownerName: 'Andrii',
      dueDateText: 'after the call',
      priority: null,
      status: 'confirmed',
      missingInformation: [],
      acceptanceCriteria: [],
      evidence: {
        quote: "Andrii: Okay, I'll do that after the call.",
      },
    },
    {
      id: 'action-7',
      summary: 'Check available duplicate-event data',
      description: 'Check what duplicate-event data is already available.',
      ownerName: 'Nazar',
      dueDateText: null,
      priority: null,
      status: 'confirmed',
      missingInformation: [],
      acceptanceCriteria: [],
      evidence: {
        quote:
          'Nazar: I can also check what duplicate-event data we already have available.',
      },
    },
    {
      id: 'action-8',
      summary: 'Check partially_read with Product Design',
      description:
        'Check with Product Design whether partially_read is still a valid requirement and what it should mean.',
      ownerName: 'Olena',
      dueDateText: null,
      priority: null,
      status: 'confirmed',
      missingInformation: [],
      acceptanceCriteria: [],
      evidence: {
        quote:
          "Olena: In Figma there is a partially_read status, but backend currently only supports read and unread. I'm not sure what partially_read should mean. I'll check with Product Design whether this is still a valid requirement.",
      },
    },
  ],
  decisions: [
    {
      id: 'decision-1',
      summary: 'Keep lastReadAt on the server for one more release',
      description:
        'The team agreed to keep storing lastReadAt on the server for one more release.',
      context: null,
      relatedActionIds: [],
      evidence: {
        quote:
          "Olena: Agreed. We'll keep lastReadAt on the server for one more release.",
      },
    },
  ],
  risks: [
    {
      id: 'risk-1',
      description:
        'Notification metrics are not separated by event type, so last week statistics may be unavailable.',
      impact:
        'The team may be unable to retrieve clean statistics for how many users were affected.',
      mitigation: null,
      ownerName: null,
      relatedActionIds: ['action-7'],
      evidence: {
        quote:
          "Nazar: We haven't confirmed how many users were affected by duplicate notifications. Our metrics are not separated by event type, so we may not be able to retrieve last week's statistics cleanly.",
      },
    },
  ],
  openQuestions: [
    {
      id: 'question-1',
      question:
        'Is the incorrect notification badge caused by duplicate notifications, frontend caching, or a separate issue?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: ['action-1'],
      evidence: {
        quote:
          'Maria: We still don\'t know whether the incorrect notification badge is caused by duplicate notifications, frontend caching, or a separate issue.',
      },
    },
    {
      id: 'question-2',
      question:
        'Can Android background retries create duplicate requests or notifications?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: ['action-4'],
      evidence: {
        quote:
          "Ihor: I'm also not sure whether Android background retries can create duplicate requests or notifications.",
      },
    },
    {
      id: 'question-3',
      question: 'How many users were affected by duplicate notifications?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: ['action-7'],
      evidence: {
        quote:
          "Nazar: We haven't confirmed how many users were affected by duplicate notifications.",
      },
    },
    {
      id: 'question-4',
      question:
        'Is partially_read still a valid product requirement, and what should this status mean?',
      context:
        'The status appears in Figma while backend currently supports only read and unread.',
      relatedActionSummary: 'Check partially_read with Product Design',
      ownerName: null,
      relatedActionIds: ['action-8'],
      evidence: {
        quote:
          "Olena: In Figma there is a partially_read status, but backend currently only supports read and unread. I'm not sure what partially_read should mean. I'll check with Product Design whether this is still a valid requirement.",
      },
    },
    {
      id: 'question-5',
      question: 'Have all mobile clients migrated to the new endpoint?',
      context:
        'Unknown migration status is why the old endpoint is kept for one more release.',
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: [],
      evidence: {
        quote:
          'Maria: We don\'t know whether all mobile clients have migrated to the new endpoint yet, so we should keep the old endpoint for one more release.',
      },
    },
  ],
});

describe('RR-01 Release Readiness Review regression', () => {
  it('preserves owners, conditional commitment, open questions, and evidence through the API', async () => {
    const analysis = buildReviewedAnalysis();

    await withAnalyzeMocks(
      { analysis },
      async () => {
        const response = await request({
          method: 'POST',
          path: '/api/meetings/analyze',
          body: { transcript: fixture.transcript },
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        const result = response.body.data.analysis;
        assert.equal(
          result.actions.find((action) => action.ownerName === 'Olena')
            ?.ownerName,
          'Olena',
        );
        assert.equal(
          result.actions.find((action) =>
            action.summary.toLowerCase().includes('payload'),
          )?.dueDateText,
          null,
        );
        assert.equal(
          result.actions.find((action) => action.ownerName === 'Andrii')
            ?.dueDateText,
          'after the call',
        );
        assert.equal(
          result.actions
            .find((action) => action.dueDateText === 'Thursday')
            ?.missingInformation.some((entry) =>
              /deadline/i.test(entry),
            ),
          false,
        );

        assert.ok(
          result.openQuestions.some((question) =>
            /partially_read/i.test(question.question),
          ),
        );
        // Meeting-level outcomes (no related Action) are dropped by the validator:
        // the lastReadAt decision and the mobile-client migration question.
        assert.deepEqual(result.decisions, []);
        assert.equal(
          result.openQuestions.some((question) =>
            /migrated|new endpoint|mobile clients/i.test(question.question),
          ),
          false,
        );

        assert.equal(
          result.actions.some((action) =>
            /frontend state management/i.test(
              `${action.summary} ${action.description}`,
            ),
          ),
          false,
        );

        const evaluation = evaluateScenario(
          fixture.expected,
          result,
          fixture.transcript,
        );
        assert.equal(evaluation.matching.actions.falseNegatives, 0);
        assert.equal(evaluation.matching.openQuestions.falseNegatives, 0);
        assert.equal(evaluation.matching.decisions.falseNegatives, 0);
        assert.equal(evaluation.evidenceIssues.length, 0);
        assert.equal(evaluation.invented.length, 0);
      },
    );
  });
});
