import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { request } from '../helpers.js';
import { withAnalyzeMocks } from '../helpers/mock-anthropic.js';
import { evaluateScenario } from '../evaluation/scoring.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, '../fixtures/mat-01-supplementary');

const loadSupplementaryFixtures = () =>
  readdirSync(fixturesDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) =>
      JSON.parse(readFileSync(join(fixturesDir, name), 'utf8')),
    );

const analysisForFixture = (fixture) => {
  switch (fixture.id) {
    case 'SUP-01':
      return {
        actions: [
          {
            id: 'action-1',
            summary: 'Prepare failover runbook',
            description: 'Alex will prepare a failover runbook before go-live.',
            ownerName: 'Alex',
            dueDateText: 'before go-live',
            priority: null,
            status: 'confirmed',
            missingInformation: [],
      acceptanceCriteria: [],
            evidence: {
              quote:
                'Alex: Agreed. I own the risk and will prepare the failover runbook.',
            },
          },
        ],
        decisions: [],
        risks: [
          {
            id: 'risk-1',
            description:
              'Launching without the failover plan risks payments going offline during a region outage.',
            impact: 'Payments could go offline during a region outage.',
            mitigation: 'Prepare a failover runbook before go-live.',
            ownerName: 'Alex',
            relatedActionIds: ['action-1'],
            evidence: {
              quote:
                'Priya: Launching without the failover plan is a risk because a region outage would take payments offline.',
            },
          },
        ],
        openQuestions: [],
      };
    case 'SUP-02':
      return {
        actions: [],
        decisions: [],
        risks: [
          {
            id: 'risk-1',
            description:
              'Vendor API rate limits may slow load tests next week.',
            impact: 'Load tests may be slower.',
            mitigation: null,
            ownerName: null,
            relatedActionIds: [],
            evidence: {
              quote:
                'Dana: There is a risk that the vendor API rate limits will slow our load tests next week.',
            },
          },
        ],
        openQuestions: [],
      };
    case 'SUP-03':
      return {
        actions: [
          {
            id: 'action-1',
            summary: 'Get a decision on the identity provider',
            description: 'Nina will own getting a decision on the identity provider.',
            ownerName: 'Nina',
            dueDateText: null,
            priority: null,
            status: 'confirmed',
            missingInformation: [],
            acceptanceCriteria: [],
            evidence: {
              quote: 'Nina: Yes. I will own getting a decision on the identity provider.',
            },
          },
        ],
        decisions: [],
        risks: [],
        openQuestions: [
          {
            id: 'question-1',
            question: 'Which identity provider will the client approve?',
            context: 'Client approval is still unknown.',
            relatedActionSummary: null,
            ownerName: 'Nina',
            relatedActionIds: ['action-1'],
            evidence: {
              quote:
                'Lee: We still do not know which identity provider the client will approve.',
            },
          },
        ],
      };
    case 'SUP-04':
      return {
        actions: [],
        decisions: [],
        risks: [],
        openQuestions: [
          {
            id: 'question-1',
            question: 'What is the final budget for the pilot?',
            context: 'Nobody is assigned yet.',
            relatedActionSummary: null,
            ownerName: null,
            relatedActionIds: [],
            evidence: {
              quote: 'Sam: What is the final budget for the pilot?',
            },
          },
        ],
      };
    default:
      throw new Error(`No mock analysis mapped for ${fixture.id}`);
  }
};

describe('MAT-01 Phase 5 — supplementary mitigation/ownership fixtures', () => {
  it('loads all four supplementary fixtures', () => {
    const fixtures = loadSupplementaryFixtures();
    assert.equal(fixtures.length, 4);
    assert.deepEqual(
      fixtures.map((fixture) => fixture.id),
      ['SUP-01', 'SUP-02', 'SUP-03', 'SUP-04'],
    );
  });

  for (const fixture of loadSupplementaryFixtures()) {
    it(`preserves expected ${fixture.id} fields through API + Business Validator`, async () => {
      const mockedAnalysis = analysisForFixture(fixture);

      await withAnalyzeMocks(
        { analysis: mockedAnalysis },
        async () => {
          const response = await request({
            method: 'POST',
            path: '/api/meetings/analyze',
            body: { transcript: fixture.transcript },
          });

          assert.equal(response.status, 200);
          assert.equal(response.body.success, true);

          const analysis = response.body.data.analysis;
          assert.ok(Array.isArray(analysis.actions));
          assert.ok(Array.isArray(analysis.decisions));
          assert.ok(Array.isArray(analysis.risks));
          assert.ok(Array.isArray(analysis.openQuestions));

          const evaluation = evaluateScenario(
            fixture.expected,
            analysis,
            fixture.transcript,
          );

          assert.equal(
            evaluation.findings.filter((finding) => finding.type === 'must_not_invent')
              .length,
            0,
            JSON.stringify(evaluation.findings),
          );
          assert.equal(evaluation.matching.risks.falseNegatives, 0);
          assert.equal(evaluation.matching.openQuestions.falseNegatives, 0);

          if (fixture.id === 'SUP-01') {
            assert.equal(analysis.risks[0].ownerName, 'Alex');
            assert.match(analysis.risks[0].mitigation ?? '', /failover|runbook/i);
          }
          if (fixture.id === 'SUP-02') {
            // Meeting-level (no Action): the model's unlinked Risk is dropped.
            assert.deepEqual(analysis.risks, []);
            assert.ok(response.body.data.validation.warnings.some((w) => /UNLINKED_OUTCOME_DROPPED/.test(w)));
          }
          if (fixture.id === 'SUP-03') {
            assert.equal(analysis.openQuestions[0].ownerName, 'Nina');
          }
          if (fixture.id === 'SUP-04') {
            assert.deepEqual(analysis.openQuestions, []);
            assert.ok(response.body.data.validation.warnings.some((w) => /UNLINKED_OUTCOME_DROPPED/.test(w)));
          }
        },
      );
    });
  }
});
