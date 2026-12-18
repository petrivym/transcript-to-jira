import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { request } from '../helpers.js';
import {
  createEmptyAnalysis,
  withAnalyzeMocks,
} from '../helpers/mock-anthropic.js';
import {
  loadScenarioFixtures,
  TEN_SCENARIOS_DOCUMENT,
} from '../helpers/scenarios.js';

const analyze = (transcript) =>
  request({ method: 'POST', path: '/api/meetings/analyze', body: { transcript } });

const evidence = (quote) => ({ quote });

const action = (id, summary, ownerName, dueDateText, status, quote, extra = {}) => ({
  id,
  summary,
  description: summary,
  ownerName,
  ownerJiraRefs: [],
  dueDateText,
  priority: null,
  status,
  jiraIssueType: 'Task',
  missingInformation: [],
  acceptanceCriteria: [],
  evidence: evidence(quote),
  ...extra,
});

const decision = (id, summary, quote, relatedActionIds = []) => ({
  id,
  summary,
  description: summary,
  context: null,
  relatedActionIds,
  evidence: evidence(quote),
});

const risk = (id, description, relatedActionIds, quote) => ({
  id,
  description,
  impact: null,
  mitigation: null,
  ownerName: null,
  relatedActionIds,
  evidence: evidence(quote),
});

const question = (id, text, quote) => ({
  id,
  question: text,
  context: null,
  relatedActionSummary: null,
  ownerName: null,
  relatedActionIds: [],
  evidence: evidence(quote),
});

/**
 * What a correct model returns for the whole Ten Test Scenarios document
 * (mocked: no real Claude call). Evidence is taken from Transcript sections only.
 */
const correctModelOutput = () => ({
  inputValidation: { status: 'uncertain', reason: 'Structured test document' },
  actions: [
    action('action-1', 'Investigate the login issue', 'John', 'by Friday', 'confirmed', "John: I'll investigate the login issue by Friday."),
    action('action-2', 'Fix the authentication bug', 'John', 'by Thursday', 'confirmed', "John: I'll fix the authentication bug by Thursday."),
    action('action-3', 'Prepare the test cases', 'Sarah', 'before Friday', 'confirmed', "Sarah: I'll prepare the test cases before Friday."),
    action('action-4', 'Update the API documentation', 'Mike', 'next Monday', 'confirmed', "Mike: I'll update the API documentation next Monday."),
    action('action-5', 'Update the API documentation', null, 'before the release', 'candidate', 'Sarah: We need to update the API documentation before the release.'),
    action('action-6', 'Contact the payment provider', 'Mike', 'tomorrow', 'confirmed', "Mike: I'll contact the provider tomorrow."),
    action('action-7', 'Investigate dashboard performance', 'John', 'tomorrow', 'confirmed', "John: I'll investigate the dashboard performance issue tomorrow."),
    action('action-8', 'Review the deployment configuration', null, null, 'candidate', 'Sarah: Someone needs to review the deployment configuration.'),
    action('action-9', 'Fix the authentication bug', 'John', 'by Thursday', 'confirmed', "John: I'll fix it by Thursday."),
    action('action-10', 'Contact infrastructure', 'Mike', null, 'confirmed', "Mike: Okay, I'll do that."),
  ],
  // A correct model omits meeting-level outcomes (decisions / questions no Action relates to).
  decisions: [],
  risks: [
    risk('risk-1', 'No access to the payment gateway sandbox; testing may be delayed.', ['action-6'], "Sarah: We still don't have access to the payment gateway sandbox, so testing may be delayed."),
    risk('risk-2', 'Testing is blocked without staging access.', ['action-10'], "Mike: Testing is blocked because we don't have access to the staging environment."),
  ],
  openQuestions: [],
});

const inRange = (value, expected) =>
  typeof expected === 'number'
    ? value === expected
    : value >= expected.min && value <= expected.max;

const scenarioOf = (fixtures, quote) =>
  fixtures.find((fixture) => fixture.transcript.includes(quote))?.id;

describe('Ten Test Scenarios regression document (mocked model)', () => {
  const fixtures = loadScenarioFixtures();

  it('is accepted as uncertain, never rejected, and yields per-scenario counts', async () => {
    await withAnalyzeMocks({ analysis: correctModelOutput() }, async () => {
      const response = await analyze(TEN_SCENARIOS_DOCUMENT);

      assert.equal(response.status, 200);
      const { analysis, inputValidation, validation } = response.body.data;
      assert.equal(inputValidation.status, 'uncertain');
      assert.deepEqual(validation.errors, []);

      const items = {
        actions: analysis.actions,
        decisions: analysis.decisions,
        risks: analysis.risks,
        openQuestions: analysis.openQuestions,
      };

      for (const fixture of fixtures) {
        for (const [category, list] of Object.entries(items)) {
          const count = list.filter(
            (item) => scenarioOf(fixtures, item.evidence.quote) === fixture.id,
          ).length;
          assert.ok(
            inRange(count, fixture.expected.counts[category]),
            `${fixture.id} ${category}: got ${count}`,
          );
        }
      }
    });
  });

  it('keeps the same-named Action of different scenarios separate (no cross-scenario merge)', async () => {
    await withAnalyzeMocks({ analysis: correctModelOutput() }, async () => {
      const { analysis } = (await analyze(TEN_SCENARIOS_DOCUMENT)).body.data;
      const fixAuth = analysis.actions.filter(
        (a) => a.summary === 'Fix the authentication bug',
      );
      assert.equal(fixAuth.length, 2); // TS-02 and TS-10
      assert.deepEqual(
        fixAuth.map((a) => scenarioOf(fixtures, a.evidence.quote)).sort(),
        ['TS-02', 'TS-10'],
      );
      const docs = analysis.actions.filter(
        (a) => a.summary === 'Update the API documentation',
      );
      assert.equal(docs.length, 2); // TS-02 (Mike) and TS-05 (unowned)
    });
  });

  it('never assigns owners from another scenario and respects forbidden owners', async () => {
    await withAnalyzeMocks({ analysis: correctModelOutput() }, async () => {
      const { analysis } = (await analyze(TEN_SCENARIOS_DOCUMENT)).body.data;
      for (const item of analysis.actions) {
        if (item.ownerName == null) continue;
        const scenario = fixtures.find((f) => f.transcript.includes(item.evidence.quote));
        assert.ok(scenario.transcript.includes(item.ownerName), `${item.id}`);
      }
      const ts09 = analysis.actions.filter(
        (a) => scenarioOf(fixtures, a.evidence.quote) === 'TS-09',
      );
      assert.ok(ts09.every((a) => a.ownerName == null && a.status === 'candidate'));
    });
  });

  it("applies each scenario's own \"Priority:\" header to that scenario's Actions", async () => {
    const expected = { 'TS-01': 'Highest', 'TS-02': 'High', 'TS-05': 'Highest' };
    await withAnalyzeMocks({ analysis: correctModelOutput() }, async () => {
      const { analysis } = (await analyze(TEN_SCENARIOS_DOCUMENT)).body.data;
      let checked = 0;
      for (const action of analysis.actions) {
        const id = scenarioOf(fixtures, action.evidence.quote);
        if (expected[id]) {
          assert.equal(action.priority, expected[id], `${action.id} (${id})`);
          checked += 1;
        }
      }
      assert.ok(checked > 0);
    });
  });

  it('drops items whose evidence is quoted from Expected Output / Expected Result / Must Not Invent', async () => {
    const output = correctModelOutput();
    output.decisions.push(
      decision('decision-1', 'Use SQL Server', 'Alex: Agreed. SQL Server it is.', ['action-1']),
      decision('decision-4', 'Invented from guidance', '- Actions: 1', ['action-1']),
      decision('decision-5', 'Invented from result', 'The agent returns 1 Action(s)', ['action-1']),
      decision('decision-6', 'Invented from constraint', '- root cause', ['action-1']),
    );
    await withAnalyzeMocks({ analysis: output }, async () => {
      const { analysis, validation } = (await analyze(TEN_SCENARIOS_DOCUMENT)).body.data;
      // Only the decision grounded in a Transcript section survives.
      assert.deepEqual(analysis.decisions.map((d) => d.id), ['decision-1']);
      assert.equal(
        validation.errors.filter((e) => /INVALID_EVIDENCE/.test(e)).length +
          validation.warnings.filter((w) => /not an exact transcript substring/.test(w)).length,
        3,
      );
    });
  });

  it('rejects a quote that spans two scenarios', async () => {
    const output = correctModelOutput();
    output.decisions.push(
      decision('decision-1', 'Use SQL Server', 'Alex: Agreed. SQL Server it is.', ['action-1']),
      decision(
        'decision-4',
        'Spanning',
        "John: I'll investigate the login issue by Friday.\n\n### Expected Output",
        ['action-1'],
      ),
    );
    await withAnalyzeMocks({ analysis: output }, async () => {
      const { analysis } = (await analyze(TEN_SCENARIOS_DOCUMENT)).body.data;
      assert.deepEqual(analysis.decisions.map((d) => d.id), ['decision-1']);
    });
  });

  it('drops meeting-level decisions and open questions that no Action relates to', async () => {
    const output = correctModelOutput();
    output.decisions.push(
      decision('decision-1', 'Use SQL Server', 'Alex: Agreed. SQL Server it is.'),
      decision('decision-2', 'Release on Monday', 'Sarah: Agreed. Monday it is.'),
    );
    output.openQuestions.push(
      question('question-1', 'Who owns the API documentation?', "Sarah: We haven't assigned anyone yet. Let's clarify that tomorrow."),
    );
    await withAnalyzeMocks({ analysis: output }, async () => {
      const { analysis, validation } = (await analyze(TEN_SCENARIOS_DOCUMENT)).body.data;
      assert.deepEqual(analysis.decisions, []);
      assert.deepEqual(analysis.openQuestions, []);
      assert.equal(validation.warnings.filter((w) => /UNLINKED_OUTCOME_DROPPED/.test(w)).length, 3);
      // Linked outcomes (the payment-gateway and staging risks) are unaffected.
      assert.equal(analysis.risks.length, 2);
    });
  });

  it('forces "uncertain" even if the model calls the document valid', async () => {
    await withAnalyzeMocks(
      { analysis: correctModelOutput(), inputValidation: { status: 'valid', reason: null } },
      async () => {
        const response = await analyze(TEN_SCENARIOS_DOCUMENT);
        assert.equal(response.status, 200);
        assert.equal(response.body.data.inputValidation.status, 'uncertain');
      },
    );
  });

  it('does not reject the document with 422 even if the model says invalid', async () => {
    await withAnalyzeMocks(
      {
        analysis: createEmptyAnalysis(),
        inputValidation: { status: 'invalid', reason: 'QA test specification' },
      },
      async () => {
        const response = await analyze(TEN_SCENARIOS_DOCUMENT);
        assert.equal(response.status, 200);
        assert.equal(response.body.data.inputValidation.status, 'uncertain');
      },
    );
  });

  it('sends the structured-document rules in the single analysis prompt', async () => {
    const calls = await withAnalyzeMocks({ analysis: createEmptyAnalysis() }, async () => {
      await analyze(TEN_SCENARIOS_DOCUMENT);
    });
    assert.equal(calls.length, 1);
    const system = calls[0].system;
    assert.match(system, /<structured_document_rules>/);
    assert.match(system, /Each scenario is an independent context/);
    assert.match(system, /"Transcript" section is the only source/);
    assert.match(system, /"Must Not Invent" lists hard constraints/);
    assert.match(system, /header is the priority of that scenario's Actions/);
    assert.equal(calls[0].messages[0].content, TEN_SCENARIOS_DOCUMENT);
  });

  it('keeps a scenario with no commitments free of Actions (TS-03, TS-04, TS-07)', async () => {
    await withAnalyzeMocks({ analysis: correctModelOutput() }, async () => {
      const { analysis } = (await analyze(TEN_SCENARIOS_DOCUMENT)).body.data;
      for (const id of ['TS-03', 'TS-04', 'TS-07']) {
        const actions = analysis.actions.filter(
          (a) => scenarioOf(fixtures, a.evidence.quote) === id,
        );
        assert.equal(actions.length, 0, id);
      }
    });
  });
});
describe('Follow-up tickets through the API (TS-04, TS-05, TS-09; mocked model)', () => {
  const fixtures = loadScenarioFixtures();
  const transcriptOf = (id) => fixtures.find((fixture) => fixture.id === id).transcript;

  it('TS-04: a model that turns the suggestion into a Follow-up gets it removed', async () => {
    const output = {
      ...createEmptyAnalysis(),
      actions: [
        action(
          'action-1',
          'Improve the logging',
          null,
          null,
          'candidate',
          'John: Maybe we should improve the logging.',
        ),
      ],
    };
    await withAnalyzeMocks({ analysis: output }, async () => {
      const response = await analyze(transcriptOf('TS-04'));
      assert.equal(response.status, 200);
      const { analysis, validation } = response.body.data;
      assert.deepEqual(analysis.actions, []);
      assert.ok(validation.warnings.some((w) => /SUGGESTION_NOT_FOLLOW_UP/.test(w)));
    });
  });

  it('TS-04: a model that correctly returns nothing yields no ticket', async () => {
    await withAnalyzeMocks({ analysis: createEmptyAnalysis() }, async () => {
      const { analysis } = (await analyze(transcriptOf('TS-04'))).body.data;
      assert.deepEqual(analysis.actions, []);
    });
  });

  it('TS-05: one unowned Follow-up with the relative deadline, evidence and missing information', async () => {
    const output = {
      ...createEmptyAnalysis(),
      actions: [
        action(
          'action-1',
          'Update the API documentation',
          null,
          'before the release',
          'candidate',
          'Sarah: We need to update the API documentation before the release.',
          { missingInformation: ['Responsible person'], jiraIssueType: 'Bug' },
        ),
      ],
    };
    await withAnalyzeMocks({ analysis: output }, async () => {
      const { analysis } = (await analyze(transcriptOf('TS-05'))).body.data;
      assert.equal(analysis.actions.length, 1);
      assert.deepEqual(
        {
          status: analysis.actions[0].status,
          ownerName: analysis.actions[0].ownerName,
          dueDateText: analysis.actions[0].dueDateText,
          jiraIssueType: analysis.actions[0].jiraIssueType,
          missingInformation: analysis.actions[0].missingInformation,
          quote: analysis.actions[0].evidence.quote,
        },
        {
          status: 'candidate',
          ownerName: null,
          dueDateText: 'before the release',
          jiraIssueType: 'Task',
          missingInformation: ['Responsible person'],
          quote: 'Sarah: We need to update the API documentation before the release.',
        },
      );
    });
  });

  it('TS-05: the model repeating the same Follow-up twice creates one ticket', async () => {
    const quote = 'Sarah: We need to update the API documentation before the release.';
    const output = {
      ...createEmptyAnalysis(),
      actions: [
        action('action-1', 'Update the API documentation', null, 'before the release', 'candidate', quote),
        action('action-2', 'Update API documentation', null, 'before the release', 'candidate', quote),
      ],
    };
    await withAnalyzeMocks({ analysis: output }, async () => {
      const { analysis } = (await analyze(transcriptOf('TS-05'))).body.data;
      assert.deepEqual(analysis.actions.map((a) => a.id), ['action-1']);
    });
  });

  it('TS-09: one unowned Follow-up; John and Mike are not assigned', async () => {
    const output = {
      ...createEmptyAnalysis(),
      actions: [
        action(
          'action-1',
          'Review the deployment configuration',
          'John',
          null,
          'candidate',
          'Sarah: Someone needs to review the deployment configuration.',
          { missingInformation: ['Responsible person'] },
        ),
      ],
      openQuestions: [
        question(
          'question-1',
          'Who takes the deployment configuration review?',
          "Mike: Let's discuss who takes that after the meeting.",
        ),
      ],
    };
    output.openQuestions[0].relatedActionIds = ['action-1'];
    await withAnalyzeMocks({ analysis: output }, async () => {
      const { analysis } = (await analyze(transcriptOf('TS-09'))).body.data;
      assert.equal(analysis.actions.length, 1);
      assert.equal(analysis.actions[0].ownerName, null);
      assert.equal(analysis.actions[0].status, 'candidate');
      assert.equal(analysis.actions[0].dueDateText, null);
      assert.deepEqual(analysis.openQuestions[0].relatedActionIds, ['action-1']);
    });
  });

  it('sends the Follow-up rules and the TS-09 example in the single analysis prompt', async () => {
    const calls = await withAnalyzeMocks({ analysis: createEmptyAnalysis() }, async () => {
      await analyze(transcriptOf('TS-09'));
    });
    const system = calls[0].system;
    assert.match(system, /Candidate Action Items are Follow-ups/);
    assert.match(system, /A suggestion or discussion topic .* is never a candidate/);
    assert.match(system, /Ambiguous ownership \(Follow-up\)/);
  });
});
