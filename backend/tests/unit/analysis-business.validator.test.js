import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ANALYSIS_VALIDATION_CODES,
  validateAnalysisBusinessRules,
} from '../../src/validators/analysis-business.validator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(
  __dirname,
  '../fixtures/analysis-business-validator',
);

const loadFixture = (name) =>
  JSON.parse(readFileSync(join(fixturesDir, name), 'utf8'));

const hasCode = (findings, code) =>
  findings.some((finding) => finding.includes(`[${code}]`));

const extractCodes = (findings) =>
  findings
    .map((finding) => {
      const match = finding.match(/^\[([A-Z_]+)\]/);
      return match?.[1] ?? null;
    })
    .filter(Boolean);

const quote = 'John: I will investigate the login issue by Friday.';
const transcript = quote;

const baseAction = (overrides = {}) => ({
  id: 'action-1',
  summary: 'Investigate login issue',
  description: 'Investigate the login issue.',
  ownerName: 'John',
  dueDateText: 'Friday',
  priority: null,
  status: 'confirmed',
  missingInformation: [],
  acceptanceCriteria: [],
  evidence: { quote },
  ...overrides,
});

const baseDecision = (overrides = {}) => ({
  id: 'decision-1',
  summary: 'Use SQL Server',
  description: 'Team agreed to use SQL Server.',
  context: null,
  relatedActionIds: [],
  evidence: { quote },
  ...overrides,
});

const baseRisk = (overrides = {}) => ({
  id: 'risk-1',
  description: 'Testing may be delayed.',
  impact: null,
  relatedActionIds: [],
  evidence: { quote },
  ...overrides,
});

const baseQuestion = (overrides = {}) => ({
  id: 'question-1',
  question: 'Who owns documentation?',
  context: null,
  relatedActionSummary: null,
  relatedActionIds: [],
  evidence: { quote },
  ...overrides,
});

const baseAcceptanceCriterion = (overrides = {}) => ({
  id: 'criterion-1',
  description: 'Login works on staging after the fix.',
  evidence: { quote },
  ...overrides,
});

describe('validateAnalysisBusinessRules', () => {
  describe('required IDs', () => {
    it('accepts valid IDs for all categories', () => {
      const fixture = loadFixture('valid-analysis.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, true);
      assert.equal(result.analysis.actions[0].id, 'action-1');
      assert.equal(result.analysis.decisions[0].id, 'decision-1');
      assert.equal(result.analysis.risks[0].id, 'risk-1');
    });

    it('reports MISSING_ITEM_ID for null action id without inventing a replacement', () => {
      const fixture = loadFixture('missing-action-id.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, false);
      assert.ok(
        hasCode(result.errors, ANALYSIS_VALIDATION_CODES.MISSING_ITEM_ID),
      );
      assert.equal(result.analysis.actions.length, 0);
    });

    for (const [category, build] of [
      ['Action', (badId) => ({ actions: [baseAction({ id: badId })] })],
      ['Decision', (badId) => ({ decisions: [baseDecision({ id: badId })] })],
      ['Risk', (badId) => ({ risks: [baseRisk({ id: badId })] })],
      [
        'Open question',
        (badId) => ({ openQuestions: [baseQuestion({ id: badId })] }),
      ],
      [
        'Acceptance criterion',
        (badId) => ({
          actions: [
            baseAction({
              acceptanceCriteria: [baseAcceptanceCriterion({ id: badId })],
            }),
          ],
        }),
      ],
    ]) {
      for (const badId of [null, '', undefined]) {
        it(`reports MISSING_ITEM_ID for ${category} id=${JSON.stringify(badId)}`, () => {
          const partial = build(badId);
          const result = validateAnalysisBusinessRules(transcript, {
            actions: [],
            decisions: [],
            risks: [],
            openQuestions: [],
            ...partial,
          });

          assert.equal(result.isValid, false);
          assert.ok(
            hasCode(result.errors, ANALYSIS_VALIDATION_CODES.MISSING_ITEM_ID),
          );
        });
      }
    }
  });

  describe('relationship fields', () => {
    it('keeps empty relatedActionIds as meeting-level', () => {
      const result = validateAnalysisBusinessRules(transcript, {
        actions: [baseAction()],
        decisions: [baseDecision({ relatedActionIds: [] })],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.isValid, true);
      assert.deepEqual(result.analysis.decisions[0].relatedActionIds, []);
    });

    it('preserves nested acceptanceCriteria on actions', () => {
      const result = validateAnalysisBusinessRules(transcript, {
        actions: [
          baseAction({
            acceptanceCriteria: [baseAcceptanceCriterion()],
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.isValid, true);
      assert.equal(result.analysis.actions[0].acceptanceCriteria.length, 1);
      assert.equal(
        result.analysis.actions[0].acceptanceCriteria[0].description,
        'Login works on staging after the fix.',
      );
      assert.equal(
        result.analysis.actions[0].acceptanceCriteria[0].id,
        'criterion-1',
      );
    });

    it('defaults missing nested acceptanceCriteria to an empty array', () => {
      const action = baseAction();
      delete action.acceptanceCriteria;
      const result = validateAnalysisBusinessRules(transcript, {
        actions: [action],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.isValid, true);
      assert.deepEqual(result.analysis.actions[0].acceptanceCriteria, []);
    });

    it('preserves valid relatedActionIds', () => {
      const fixture = loadFixture('multiple-relationships.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, true);
      assert.deepEqual(
        result.analysis.risks[0].relatedActionIds,
        fixture.expected.riskRelatedActionIds,
      );
    });

    it('reports INVALID_RELATED_ACTION_IDS when field is missing', () => {
      const fixture = loadFixture('missing-related-action-ids.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, false);
      assert.ok(
        hasCode(
          result.errors,
          ANALYSIS_VALIDATION_CODES.INVALID_RELATED_ACTION_IDS,
        ),
      );
      assert.equal(result.analysis.decisions.length, 0);
    });

    for (const [label, value] of [
      ['null', null],
      ['string', 'action-1'],
      ['object', { action: 'action-1' }],
    ]) {
      it(`reports INVALID_RELATED_ACTION_IDS for ${label}`, () => {
        const result = validateAnalysisBusinessRules(transcript, {
          actions: [baseAction()],
          decisions: [],
          risks: [baseRisk({ relatedActionIds: value })],
          openQuestions: [],
        });

        assert.equal(result.isValid, false);
        assert.ok(
          hasCode(
            result.errors,
            ANALYSIS_VALIDATION_CODES.INVALID_RELATED_ACTION_IDS,
          ),
        );
        assert.equal(result.analysis.risks.length, 0);
      });
    }
  });

  describe('duplicate IDs', () => {
    it('reports DUPLICATE_ITEM_ID within Actions', () => {
      const fixture = loadFixture('duplicate-item-ids.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, false);
      assert.ok(
        hasCode(result.errors, ANALYSIS_VALIDATION_CODES.DUPLICATE_ITEM_ID),
      );
    });

    it('allows the same id string across different categories', () => {
      const shared = 'item-1';
      const result = validateAnalysisBusinessRules(transcript, {
        actions: [baseAction({ id: shared })],
        decisions: [baseDecision({ id: shared })],
        risks: [baseRisk({ id: shared })],
        openQuestions: [baseQuestion({ id: shared })],
      });

      assert.equal(result.isValid, true);
      assert.ok(
        !hasCode(result.errors, ANALYSIS_VALIDATION_CODES.DUPLICATE_ITEM_ID),
      );
    });

    for (const [category, analysis] of [
      [
        'Decisions',
        {
          actions: [],
          decisions: [
            baseDecision({ id: 'decision-1' }),
            baseDecision({
              id: 'decision-1',
              summary: 'Other decision',
            }),
          ],
          risks: [],
          openQuestions: [],
        },
      ],
      [
        'Risks',
        {
          actions: [],
          decisions: [],
          risks: [
            baseRisk({ id: 'risk-1' }),
            baseRisk({ id: 'risk-1', description: 'Other risk' }),
          ],
          openQuestions: [],
        },
      ],
      [
        'Open Questions',
        {
          actions: [],
          decisions: [],
          risks: [],
          openQuestions: [
            baseQuestion({ id: 'question-1' }),
            baseQuestion({ id: 'question-1', question: 'Other question?' }),
          ],
        },
      ],
    ]) {
      it(`reports DUPLICATE_ITEM_ID within ${category}`, () => {
        const result = validateAnalysisBusinessRules(transcript, analysis);
        assert.equal(result.isValid, false);
        assert.ok(
          hasCode(result.errors, ANALYSIS_VALIDATION_CODES.DUPLICATE_ITEM_ID),
        );
      });
    }
  });

  describe('unknown Action references', () => {
    it('reports UNKNOWN_RELATED_ACTION_ID and sets isValid false', () => {
      const fixture = loadFixture('unknown-action-reference.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, false);
      assert.ok(
        hasCode(
          result.errors,
          ANALYSIS_VALIDATION_CODES.UNKNOWN_RELATED_ACTION_ID,
        ),
      );
      assert.deepEqual(result.analysis.risks[0].relatedActionIds, []);
    });
  });

  describe('Action deduplication and remapping', () => {
    it('remaps relationships from removed duplicate Action IDs', () => {
      const fixture = loadFixture('duplicate-actions.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, true);
      assert.deepEqual(
        result.analysis.actions.map((action) => action.id),
        ['action-1'],
      );
      assert.deepEqual(result.analysis.risks[0].relatedActionIds, ['action-1']);
      assert.ok(
        hasCode(
          result.warnings,
          ANALYSIS_VALIDATION_CODES.RELATIONSHIP_REMAPPED,
        ),
      );
      assert.equal(
        result.analysis.actions.some((action) => action.id === 'action-2'),
        false,
      );
    });

    it('does not create duplicate relatedActionIds after remapping', () => {
      const localTranscript =
        'Mike: I will request staging access today. Blocked without staging.';
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            id: 'action-1',
            summary: 'Request staging access',
            ownerName: 'Mike',
            dueDateText: 'today',
            evidence: { quote: 'Mike: I will request staging access today.' },
          }),
          baseAction({
            id: 'action-2',
            summary: 'Request staging access',
            ownerName: 'Mike',
            dueDateText: 'today',
            evidence: { quote: 'Mike: I will request staging access today.' },
          }),
        ],
        decisions: [],
        risks: [
          baseRisk({
            relatedActionIds: ['action-1', 'action-2'],
            description: 'Blocked without staging.',
            evidence: { quote: 'Blocked without staging.' },
          }),
        ],
        openQuestions: [],
      });

      assert.deepEqual(result.analysis.risks[0].relatedActionIds, ['action-1']);
    });
  });

  describe('evidence-rejected Actions', () => {
    it('drops rejected Action refs with RELATIONSHIP_DROPPED_EVIDENCE and keeps the Risk', () => {
      const fixture = loadFixture('evidence-rejected-action.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.isValid, false);
      assert.ok(
        hasCode(result.errors, ANALYSIS_VALIDATION_CODES.INVALID_EVIDENCE),
      );
      assert.ok(
        hasCode(
          result.warnings,
          ANALYSIS_VALIDATION_CODES.RELATIONSHIP_DROPPED_EVIDENCE,
        ),
      );
      assert.equal(result.analysis.risks.length, 1);
      assert.deepEqual(result.analysis.risks[0].relatedActionIds, []);
    });
  });

  describe('ambiguous duplicate Action IDs', () => {
    it('skips remapping and emits RELATIONSHIP_DROPPED_UNAVAILABLE', () => {
      const localTranscript =
        'John: I will fix auth by Thursday. Sarah: I will prepare tests before Friday. Blocked without staging.';
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            id: 'action-1',
            summary: 'Fix authentication',
            ownerName: 'John',
            dueDateText: 'Thursday',
            evidence: { quote: 'John: I will fix auth by Thursday.' },
          }),
          baseAction({
            id: 'action-1',
            summary: 'Prepare tests',
            ownerName: 'Sarah',
            dueDateText: 'Friday',
            evidence: { quote: 'Sarah: I will prepare tests before Friday.' },
          }),
          baseAction({
            id: 'action-2',
            summary: 'Fix authentication',
            ownerName: 'John',
            dueDateText: 'Thursday',
            evidence: { quote: 'John: I will fix auth by Thursday.' },
          }),
        ],
        decisions: [],
        risks: [
          baseRisk({
            relatedActionIds: ['action-2'],
            description: 'Blocked without staging.',
            evidence: { quote: 'Blocked without staging.' },
          }),
        ],
        openQuestions: [],
      });

      assert.equal(result.isValid, false);
      assert.ok(
        hasCode(result.errors, ANALYSIS_VALIDATION_CODES.DUPLICATE_ITEM_ID),
      );
      assert.ok(
        !hasCode(
          result.warnings,
          ANALYSIS_VALIDATION_CODES.RELATIONSHIP_REMAPPED,
        ),
      );
      assert.ok(
        hasCode(
          result.warnings,
          ANALYSIS_VALIDATION_CODES.RELATIONSHIP_DROPPED_UNAVAILABLE,
        ),
      );
      assert.deepEqual(result.analysis.risks[0].relatedActionIds, []);
    });
  });

  describe('input immutability', () => {
    it('does not mutate the original analysis object or nested arrays', () => {
      const fixture = loadFixture('duplicate-actions.json');
      const original = structuredClone(fixture.analysis);
      const snapshot = JSON.stringify(fixture.analysis);

      validateAnalysisBusinessRules(fixture.transcript, fixture.analysis);

      assert.equal(JSON.stringify(fixture.analysis), snapshot);
      assert.deepEqual(
        fixture.analysis.risks[0].relatedActionIds,
        original.risks[0].relatedActionIds,
      );
    });
  });

  describe('validation result contract', () => {
    it('returns isValid true with warnings only', () => {
      const fixture = loadFixture('duplicate-actions.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.equal(result.errors.length, 0);
      assert.ok(result.warnings.length > 0);
      assert.equal(result.isValid, true);
    });

    it('returns isValid false when any hard error exists', () => {
      const fixture = loadFixture('unknown-action-reference.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );

      assert.ok(result.errors.length > 0);
      assert.equal(result.isValid, false);
    });

    it('uses ANALYSIS_VALIDATION_CODES in findings', () => {
      const fixture = loadFixture('missing-related-action-ids.json');
      const result = validateAnalysisBusinessRules(
        fixture.transcript,
        fixture.analysis,
      );
      const codes = extractCodes(result.errors);

      assert.ok(
        codes.every((code) =>
          Object.values(ANALYSIS_VALIDATION_CODES).includes(code),
        ),
      );
    });
  });

  describe('first-person owner attribution', () => {
    it('keeps Olena as owner for an explicit I\'ll self-commitment', () => {
      const localTranscript =
        "Olena: I'll check with Product Design whether this is still a valid requirement.";
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            id: 'action-1',
            summary: 'Check partially_read with Product Design',
            description:
              'Check whether partially_read is still a valid requirement.',
            ownerName: 'Olena',
            dueDateText: null,
            evidence: { quote: localTranscript },
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.analysis.actions[0].ownerName, 'Olena');
      assert.equal(
        result.warnings.some((warning) => warning.includes('Owner "Olena"')),
        false,
      );
    });

    it('keeps owner when evidence omits the speaker label but transcript attributes the line', () => {
      const localTranscript =
        "Olena: I'll check with Product Design whether this is still a valid requirement.";
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            ownerName: 'Olena',
            dueDateText: null,
            evidence: {
              quote:
                "I'll check with Product Design whether this is still a valid requirement.",
            },
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.analysis.actions[0].ownerName, 'Olena');
    });

    it('keeps owner for curly-apostrophe I\'ll commitments', () => {
      const localTranscript =
        'Olena: I\u2019ll check with Product Design whether this is still a valid requirement.';
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            ownerName: 'Olena',
            dueDateText: null,
            evidence: { quote: localTranscript },
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.analysis.actions[0].ownerName, 'Olena');
    });

    it('keeps Maria as owner for a conditional I\'ll commitment', () => {
      const localTranscript =
        "Maria: I'll send you the payload if I find a reproducible case.";
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            summary: 'Send example payload',
            description:
              'Send the example payload if a reproducible case is found.',
            ownerName: 'Maria',
            dueDateText: null,
            evidence: { quote: localTranscript },
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.analysis.actions[0].ownerName, 'Maria');
    });

    it('clears an invented owner with no commitment or assignment cues', () => {
      const localTranscript =
        'Sarah: The documentation still needs work before the release. John agrees it is important.';
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            summary: 'Update documentation',
            description: 'Update documentation before the release.',
            ownerName: 'John',
            dueDateText: 'before the release',
            status: 'candidate',
            evidence: {
              quote:
                'Sarah: The documentation still needs work before the release.',
            },
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.equal(result.analysis.actions[0].ownerName, null);
      assert.ok(
        result.warnings.some((warning) =>
          warning.includes('ownership is not supported'),
        ),
      );
    });
  });

  describe('missingInformation consistency', () => {
    it('removes contradictory deadline-missing entries when dueDateText is set', () => {
      const localTranscript =
        'Maria: I will investigate backend retries by Thursday.';
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            summary: 'Investigate backend retries',
            description: 'Investigate backend retries and idempotency.',
            ownerName: 'Maria',
            dueDateText: 'Thursday',
            missingInformation: [
              'Deadline is not stated',
              'Needs a reproducible payload',
            ],
            evidence: { quote: localTranscript },
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.deepEqual(result.analysis.actions[0].missingInformation, [
        'Needs a reproducible payload',
      ]);
      assert.ok(
        result.warnings.some((warning) =>
          warning.includes('contradicted the populated dueDateText'),
        ),
      );
    });

    it('preserves prerequisites when they do not contradict dueDateText', () => {
      const localTranscript =
        'Andrii: Okay, I will post the Support message after the call.';
      const result = validateAnalysisBusinessRules(localTranscript, {
        actions: [
          baseAction({
            summary: 'Post Support message',
            description: 'Post a short message in the support channel.',
            ownerName: 'Andrii',
            dueDateText: 'after the call',
            missingInformation: ['Exact channel name'],
            evidence: { quote: localTranscript },
          }),
        ],
        decisions: [],
        risks: [],
        openQuestions: [],
      });

      assert.deepEqual(result.analysis.actions[0].missingInformation, [
        'Exact channel name',
      ]);
    });
  });
});
