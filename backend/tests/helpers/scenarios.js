import { readdirSync, readFileSync } from 'node:fs';

const fixturesDir = new URL('../fixtures/analyzer-benchmark/', import.meta.url);

/** The 10 benchmark scenarios (TS-01 ... TS-10) with their expectations. */
export const loadScenarioFixtures = () =>
  readdirSync(fixturesDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => JSON.parse(readFileSync(new URL(name, fixturesDir), 'utf8')));

/** The structured "Ten Test Scenarios" regression document. */
export const TEN_SCENARIOS_DOCUMENT = readFileSync(
  new URL('../fixtures/ten-test-scenarios.md', import.meta.url),
  'utf8',
);