import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getEvidenceSource,
  isScenarioDocument,
  parseScenarioDocument,
  SCENARIO_BREAK,
} from '../../src/helpers/scenario-document.js';
import { loadScenarioFixtures, TEN_SCENARIOS_DOCUMENT } from '../helpers/scenarios.js';

describe('scenario document parser', () => {
  it('splits the Ten Test Scenarios document into 10 independent Transcript sections', () => {
    const document = parseScenarioDocument(TEN_SCENARIOS_DOCUMENT);
    assert.ok(document);
    assert.deepEqual(
      document.scenarios.map((scenario) => scenario.id),
      Array.from({ length: 10 }, (_, i) => `TS-${String(i + 1).padStart(2, '0')}`),
    );

    for (const fixture of loadScenarioFixtures()) {
      const scenario = document.scenarios.find((s) => s.id === fixture.id);
      assert.equal(scenario.transcript, fixture.transcript.trim(), fixture.id);
    }
  });

  it('keeps Expected Output, Must Not Invent, Expected Result and metadata out of the evidence source', () => {
    const source = getEvidenceSource(TEN_SCENARIOS_DOCUMENT);
    assert.ok(!/Priority:/.test(source));
    assert.ok(!/Expected Output|Expected Result|Must Not Invent/.test(source));
    assert.ok(!/The agent returns/.test(source));
    assert.equal(source.split(SCENARIO_BREAK).length, 10);
  });

  it('contains every benchmark transcript verbatim', () => {
    for (const fixture of loadScenarioFixtures()) {
      assert.ok(TEN_SCENARIOS_DOCUMENT.includes(fixture.transcript), fixture.id);
    }
  });

  it('does not treat a plain meeting transcript as a scenario document', () => {
    const plain = 'John: I will fix the bug by Friday.\nSarah: Agreed.';
    assert.equal(isScenarioDocument(plain), false);
    assert.equal(getEvidenceSource(plain), plain);
  });

});
