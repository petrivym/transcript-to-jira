/**
 * Rescore saved scenario JSON files after fixture/matcher changes (no Claude calls).
 *
 * Usage:
 *   node tests/evaluation/rescore-from-results.js --run-id=baseline --label=baseline
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Import scoring helpers by re-executing evaluation module is awkward; duplicate minimal import via dynamic path.
// Instead, spawn the evaluate functions by importing a shared scorer — for simplicity, inline a require of evaluateScenario
// by exporting them from analyzer.evaluation.js would need a refactor. Here we import the evaluation file's
// sibling scorer by reading scenarios and calling evaluate via child process is heavy.
// Minimal approach: dynamically import analyzer.evaluation.js after patching exports.

const evaluationPath = join(__dirname, 'analyzer.evaluation.js');
const source = readFileSync(evaluationPath, 'utf8');
if (!source.includes('export { evaluateScenario')) {
  // Temporarily not exported — use node --import with a wrapper.
}

const parseArgs = (argv) => {
  const args = { runId: null, label: 'run' };
  for (const arg of argv) {
    if (arg.startsWith('--run-id=')) args.runId = arg.slice('--run-id='.length);
    if (arg.startsWith('--label=')) args.label = arg.slice('--label='.length);
  }
  if (!args.runId) throw new Error('--run-id is required');
  return args;
};

const { runId, label } = parseArgs(process.argv.slice(2));
const fixturesDir = join(__dirname, '../fixtures/analyzer-benchmark');
const outDir = join(__dirname, '../results/analyzer-benchmark', runId);

const { evaluateScenario, aggregateMetrics } = await import(
  pathToFileURL(join(__dirname, 'scoring.js')).href
);

const fixtures = Object.fromEntries(
  readdirSync(fixturesDir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const fixture = JSON.parse(readFileSync(join(fixturesDir, name), 'utf8'));
      return [fixture.id, fixture];
    }),
);

const scenarioFiles = readdirSync(outDir).filter(
  (name) => /^TS-\d+\.json$/.test(name),
);

const scenarioResults = [];
for (const file of scenarioFiles.sort()) {
  const saved = JSON.parse(readFileSync(join(outDir, file), 'utf8'));
  const fixture = fixtures[saved.id];
  if (!fixture) {
    throw new Error(`Missing fixture for ${saved.id}`);
  }

  if (saved.error) {
    scenarioResults.push(saved);
    continue;
  }

  const evaluation = evaluateScenario(
    fixture.expected,
    saved.validatedAnalysis,
    fixture.transcript,
  );
  const updated = { ...saved, evaluation };
  writeFileSync(join(outDir, file), JSON.stringify(updated, null, 2));
  scenarioResults.push(updated);
}

const aggregate = aggregateMetrics(scenarioResults);
const report = JSON.parse(
  readFileSync(join(outDir, `${label}-report.json`), 'utf8'),
);
report.aggregate = aggregate;
report.rescoredAt = new Date().toISOString();
report.scenarios = scenarioResults.map((scenario) => ({
  id: scenario.id,
  title: scenario.title,
  error: scenario.error,
  schemaValid: scenario.schemaValid,
  validation: scenario.validation,
  evaluation: scenario.evaluation,
  usage: scenario.usage,
  cost: scenario.cost,
}));
writeFileSync(join(outDir, `${label}-report.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify(aggregate, null, 2));
