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
    it('drops outcomes with empty relatedActionIds: meeting-level outcomes are not supported', () => {
      const result = validateAnalysisBusinessRules(transcript, {
        actions: [baseAction()],
        decisions: [baseDecision({ relatedActionIds: [] })],
        risks: [baseRisk({ relatedActionIds: [] })],
        openQuestions: [baseQuestion({ relatedActionIds: [] })],
      });

      assert.equal(result.isValid, true);
      assert.deepEqual(result.analysis.decisions, []);
      assert.deepEqual(result.analysis.risks, []);
      assert.deepEqual(result.analysis.openQuestions, []);
      assert.equal(
        result.warnings.filter((message) =>
          message.includes(`[${ANALYSIS_VALIDATION_CODES.UNLINKED_OUTCOME_DROPPED}]`),
        ).length,
        3,
      );
    });

    it('keeps outcomes linked to an Action', () => {
      const result = validateAnalysisBusinessRules(transcript, {
        actions: [baseAction()],
        decisions: [baseDecision({ relatedActionIds: ['action-1'] })],
        risks: [baseRisk({ relatedActionIds: ['action-1'] })],
        openQuestions: [baseQuestion({ relatedActionIds: ['action-1'] })],
      });

      assert.equal(result.isValid, true);
      assert.equal(result.analysis.decisions.length, 1);
      assert.equal(result.analysis.risks.length, 1);
      assert.equal(result.analysis.openQuestions.length, 1);
      assert.ok(
        !hasCode(result.warnings, ANALYSIS_VALIDATION_CODES.UNLINKED_OUTCOME_DROPPED),
      );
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
      // The unknown reference leaves the Risk without any Action: it is dropped.
      assert.deepEqual(result.analysis.risks, []);
      assert.ok(
        hasCode(
          result.warnings,
          ANALYSIS_VALIDATION_CODES.UNLINKED_OUTCOME_DROPPED,
        ),
      );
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
    it('drops rejected Action refs with RELATIONSHIP_DROPPED_EVIDENCE and then the now-unlinked Risk', () => {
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
      assert.deepEqual(result.analysis.risks, []);
      assert.ok(
        hasCode(
          result.warnings,
          ANALYSIS_VALIDATION_CODES.UNLINKED_OUTCOME_DROPPED,
        ),
      );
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
      assert.deepEqual(result.analysis.risks, []);
      assert.ok(
        hasCode(
          result.warnings,
          ANALYSIS_VALIDATION_CODES.UNLINKED_OUTCOME_DROPPED,
        ),
      );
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

describe('owner grounding on the Ten Test Scenarios transcripts', () => {
  const TS02 = [
    'John: "I\'ll fix the authentication bug by Thursday."',
    'Sarah: "I\'ll prepare the test cases before Friday."',
    'Mike: "I\'ll update the API documentation next Monday."',
  ].join('\n');
  const TS05 =
    "Sarah: We need to update the API documentation before the release.\nJohn: Yes, that's important.";
  const TS09 = [
    'Sarah: Someone needs to review the deployment configuration.',
    'John: I can help.',
    "Mike: Let's discuss who takes that after the meeting.",
  ].join('\n');
  const TS10 = [
    "Sarah: Let's review the release readiness. The authentication bug is still open.",
    "John: I'll fix it by Thursday.",
    "Mike: Testing is blocked because we don't have access to the staging environment.",
    'Sarah: Mike, please contact infrastructure today.',
    "Mike: Okay, I'll do that.",
    'Mike: What about the API documentation?',
    "Sarah: We haven't assigned anyone yet. Let's clarify that tomorrow.",
  ].join('\n');

  const ownerAfterValidation = (text, ownerName, evidenceQuote) => {
    const result = validateAnalysisBusinessRules(text, {
      actions: [
        baseAction({
          ownerName,
          dueDateText: null,
          status: 'candidate',
          evidence: { quote: evidenceQuote },
        }),
      ],
      decisions: [],
      risks: [],
      openQuestions: [],
    });
    return {
      ownerName: result.analysis.actions[0].ownerName,
      warnings: result.warnings,
    };
  };

  describe('keeps owners that the evidence itself supports', () => {
    const supported = [
      ['TS-02 John, self-commitment', TS02, 'John', 'John: "I\'ll fix the authentication bug by Thursday."'],
      ['TS-02 Mike, self-commitment', TS02, 'Mike', 'Mike: "I\'ll update the API documentation next Monday."'],
      ['TS-10 Mike, "Okay, I\'ll do that."', TS10, 'Mike', "Mike: Okay, I'll do that."],
      ['TS-10 Mike, assigned by Sarah', TS10, 'Mike', 'Sarah: Mike, please contact infrastructure today.'],
      ['TS-10 Mike, quote without speaker label', TS10, 'Mike', 'please contact infrastructure today'],
      ['TS-10 John, quote without speaker label', TS10, 'John', "I'll fix it by Thursday."],
    ];
    for (const [label, text, owner, evidenceQuote] of supported) {
      it(label, () => {
        assert.equal(ownerAfterValidation(text, owner, evidenceQuote).ownerName, owner);
      });
    }
  });

  describe('clears owners that only appear in the transcript elsewhere', () => {
    const unsupported = [
      ['TS-09 "I can help" is willingness, not ownership', TS09, 'John', 'John: I can help.'],
      ['TS-09 John did not accept the review (need-statement quote)', TS09, 'John', 'Sarah: Someone needs to review the deployment configuration.'],
      ['TS-09 Mike only proposed discussing who takes it', TS09, 'Mike', "Mike: Let's discuss who takes that after the meeting."],
      ['TS-10 Mike only asked about the API documentation', TS10, 'Mike', 'Mike: What about the API documentation?'],
      ['TS-10 nobody was assigned the API documentation', TS10, 'Sarah', "Sarah: We haven't assigned anyone yet. Let's clarify that tomorrow."],
      ['TS-05 John only agreed it is important', TS05, 'John', 'Sarah: We need to update the API documentation before the release.'],
      ["TS-02 Sarah does not inherit John's task", TS02, 'Sarah', 'John: "I\'ll fix the authentication bug by Thursday."'],
    ];
    for (const [label, text, owner, evidenceQuote] of unsupported) {
      it(label, () => {
        const result = ownerAfterValidation(text, owner, evidenceQuote);
        assert.equal(result.ownerName, null);
        assert.ok(
          result.warnings.some((warning) => /ownership is not supported/.test(warning)),
        );
      });
    }
  });

  describe('"I can" commitments', () => {
    it('counts "I can do that by Friday" as a commitment', () => {
      const text = 'John: I can do that by Friday.';
      assert.equal(ownerAfterValidation(text, 'John', text).ownerName, 'John');
    });

    it('does not count "I can\'t" as a commitment', () => {
      const text = "John: I can't do that by Friday.";
      assert.equal(ownerAfterValidation(text, 'John', text).ownerName, null);
    });

    it('does not count "I can help with that" as a commitment', () => {
      const text = 'John: I can help with that.';
      assert.equal(ownerAfterValidation(text, 'John', text).ownerName, null);
    });
  });
});

describe('Follow-up tickets (candidate Actions): TS-04, TS-05, TS-09', () => {
  const TS04 = [
    'John: "Maybe we should improve the logging."',
    'Sarah: "That\'s worth considering."',
    'Mike: "We could discuss it during the next planning session."',
  ].join('\n');
  const TS05 =
    "Sarah: We need to update the API documentation before the release.\nJohn: Yes, that's important.";
  const TS09 = [
    'Sarah: Someone needs to review the deployment configuration.',
    'John: I can help.',
    "Mike: Let's discuss who takes that after the meeting.",
  ].join('\n');

  const followUp = (overrides = {}) =>
    baseAction({
      ownerName: null,
      dueDateText: null,
      status: 'candidate',
      jiraIssueType: 'Task',
      ...overrides,
    });

  const validate = (text, actions, extra = {}) =>
    validateAnalysisBusinessRules(text, {
      actions,
      decisions: [],
      risks: [],
      openQuestions: [],
      ...extra,
    });

  describe('TS-04: suggestions and discussion topics are not Follow-ups', () => {
    for (const quoteText of [
      'John: "Maybe we should improve the logging."',
      'Mike: "We could discuss it during the next planning session."',
      'Sarah: "That\'s worth considering."',
    ]) {
      it(`drops a candidate grounded only in: ${quoteText}`, () => {
        const result = validate(TS04, [
          followUp({
            summary: 'Improve the logging',
            evidence: { quote: quoteText },
          }),
        ]);

        assert.deepEqual(result.analysis.actions, []);
        assert.ok(
          hasCode(
            result.warnings,
            ANALYSIS_VALIDATION_CODES.SUGGESTION_NOT_FOLLOW_UP,
          ),
        );
        assert.equal(result.isValid, true);
      });
    }

    it('keeps a candidate whose evidence states the work is needed even if it also hedges', () => {
      const text = 'Sarah: Maybe later, but we need to improve the logging.';
      const result = validate(text, [
        followUp({
          summary: 'Improve the logging',
          evidence: { quote: text },
        }),
      ]);
      assert.equal(result.analysis.actions.length, 1);
    });
  });

  describe('TS-05: concrete unowned work becomes a Follow-up', () => {
    const quoteText =
      'Sarah: We need to update the API documentation before the release.';

    it('keeps it with no owner, the relative deadline text and its evidence', () => {
      const result = validate(TS05, [
        followUp({
          summary: 'Update the API documentation',
          dueDateText: 'before the release',
          missingInformation: ['Responsible person'],
          evidence: { quote: quoteText },
        }),
      ]);

      const [kept] = result.analysis.actions;
      assert.equal(result.analysis.actions.length, 1);
      assert.equal(kept.status, 'candidate');
      assert.equal(kept.ownerName, null);
      assert.equal(kept.dueDateText, 'before the release');
      assert.deepEqual(kept.missingInformation, ['Responsible person']);
      assert.equal(kept.evidence.quote, quoteText);
    });

    it('does not assign John, who only agreed it is important', () => {
      const result = validate(TS05, [
        followUp({
          summary: 'Update the API documentation',
          ownerName: 'John',
          evidence: { quote: quoteText },
        }),
      ]);
      assert.equal(result.analysis.actions[0].ownerName, null);
    });

    it('exports every Follow-up as a Task, even when the model says Bug', () => {
      const result = validate(TS05, [
        followUp({
          summary: 'Update the API documentation',
          jiraIssueType: 'Bug',
          evidence: { quote: quoteText },
        }),
      ]);
      assert.equal(result.analysis.actions[0].jiraIssueType, 'Task');
    });

    it('does not force Task on confirmed Actions', () => {
      const text = 'John: I will fix the login bug by Friday.';
      const result = validate(text, [
        baseAction({
          status: 'confirmed',
          jiraIssueType: 'Bug',
          evidence: { quote: text },
          dueDateText: 'Friday',
        }),
      ]);
      assert.equal(result.analysis.actions[0].jiraIssueType, 'Bug');
    });
  });

  describe('TS-09: ownership left open still yields a Follow-up', () => {
    const quoteText =
      'Sarah: Someone needs to review the deployment configuration.';

    it('keeps one unowned Follow-up and does not assign John or Mike', () => {
      for (const wrongOwner of ['John', 'Mike']) {
        const result = validate(TS09, [
          followUp({
            summary: 'Review the deployment configuration',
            ownerName: wrongOwner,
            missingInformation: ['Responsible person'],
            evidence: { quote: quoteText },
          }),
        ]);

        assert.equal(result.analysis.actions.length, 1);
        assert.equal(result.analysis.actions[0].ownerName, null);
        assert.equal(result.analysis.actions[0].status, 'candidate');
      }
    });

    it('keeps the ownership question only when it is linked to the Follow-up', () => {
      const question = (id, relatedActionIds) =>
        baseQuestion({
          id,
          question: 'Who takes the deployment configuration review?',
          relatedActionIds,
          evidence: { quote: "Mike: Let's discuss who takes that after the meeting." },
        });
      const result = validate(
        TS09,
        [
          followUp({
            summary: 'Review the deployment configuration',
            evidence: { quote: quoteText },
          }),
        ],
        { openQuestions: [question('question-1', ['action-1']), question('question-2', [])] },
      );

      assert.deepEqual(
        result.analysis.openQuestions.map((item) => item.id),
        ['question-1'],
      );
    });
  });

  describe('duplicate Follow-ups', () => {
    it('folds two Follow-ups for the same work into one', () => {
      const result = validate(TS05, [
        followUp({
          id: 'action-1',
          summary: 'Update the API documentation',
          evidence: { quote: 'Sarah: We need to update the API documentation before the release.' },
        }),
        followUp({
          id: 'action-2',
          summary: 'update API documentation.',
          evidence: { quote: 'Sarah: We need to update the API documentation before the release.' },
        }),
      ]);
      assert.deepEqual(
        result.analysis.actions.map((action) => action.id),
        ['action-1'],
      );
    });

    it('drops a Follow-up that repeats a confirmed Action and remaps its links', () => {
      const text =
        "Mike: I'll update the API documentation next Monday. Sarah: We need to update the API documentation. Mike: Blocked without access.";
      const result = validate(
        text,
        [
          baseAction({
            id: 'action-1',
            summary: 'Update the API documentation',
            ownerName: 'Mike',
            dueDateText: 'next Monday',
            status: 'confirmed',
            evidence: { quote: "Mike: I'll update the API documentation next Monday." },
          }),
          followUp({
            id: 'action-2',
            summary: 'Update API documentation',
            evidence: { quote: 'Sarah: We need to update the API documentation.' },
          }),
        ],
        {
          risks: [
            baseRisk({
              relatedActionIds: ['action-2'],
              description: 'Blocked without access.',
              evidence: { quote: 'Mike: Blocked without access.' },
            }),
          ],
        },
      );

      assert.deepEqual(
        result.analysis.actions.map((action) => action.id),
        ['action-1'],
      );
      assert.deepEqual(result.analysis.risks[0].relatedActionIds, ['action-1']);
    });

    it('keeps a Follow-up for different work', () => {
      const text =
        "Mike: I'll update the API documentation next Monday. Sarah: We also need to review the deployment configuration.";
      const result = validate(text, [
        baseAction({
          id: 'action-1',
          summary: 'Update the API documentation',
          ownerName: 'Mike',
          dueDateText: 'next Monday',
          evidence: { quote: "Mike: I'll update the API documentation next Monday." },
        }),
        followUp({
          id: 'action-2',
          summary: 'Review the deployment configuration',
          evidence: { quote: 'Sarah: We also need to review the deployment configuration.' },
        }),
      ]);
      assert.equal(result.analysis.actions.length, 2);
    });
  });
});
