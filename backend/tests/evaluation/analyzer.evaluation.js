/**
 * Real Claude API evaluation runner for Meeting Analyzer scenarios.
 * Reuses production analyzeTranscriptWithClaude + validateAnalysisBusinessRules.
 *
 * Usage:
 *   node tests/evaluation/analyzer.evaluation.js --run-id=baseline --label=baseline
 *   npm run evaluate:analyzer -- --run-id=baseline --label=baseline
 */

import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { env } from '../../src/config/env.js';
import { MEETING_ANALYSIS_SYSTEM_PROMPT } from '../../src/prompts/meeting-analysis.prompt.js';
import { AnalysisSchema } from '../../src/schemas/analysis.schema.js';
import { analyzeTranscriptWithClaude } from '../../src/services/claude-analysis.service.js';
import { normalizeTranscript } from '../../src/services/transcript-normalization.service.js';
import { validateAnalysisBusinessRules } from '../../src/validators/analysis-business.validator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, '../fixtures/analyzer-benchmark');
const resultsRoot = join(__dirname, '../results/analyzer-benchmark');

const parseArgs = (argv) => {
  const args = { runId: `run-${Date.now()}`, label: 'run' };
  for (const arg of argv) {
    if (arg.startsWith('--run-id=')) {
      args.runId = arg.slice('--run-id='.length);
    } else if (arg.startsWith('--label=')) {
      args.label = arg.slice('--label='.length);
    }
  }
  return args;
};

import { aggregateMetrics, evaluateScenario } from './scoring.js';

const loadScenarios = () =>
  readdirSync(fixturesDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) =>
      JSON.parse(readFileSync(join(fixturesDir, name), 'utf8')),
    );

const runScenario = async (scenario) => {
  const startedAt = new Date().toISOString();
  try {
    const transcript = normalizeTranscript(scenario.transcript);
    const { analysis: rawAnalysis, usage, cost } =
      await analyzeTranscriptWithClaude(transcript);
    const rawClone = structuredClone(rawAnalysis);
    const schemaParse = AnalysisSchema.safeParse(rawAnalysis);
    const validation = validateAnalysisBusinessRules(transcript, rawAnalysis);
    const evaluation = evaluateScenario(
      scenario.expected,
      validation.analysis,
      transcript,
    );

    return {
      id: scenario.id,
      title: scenario.title,
      source: scenario.source,
      startedAt,
      finishedAt: new Date().toISOString(),
      model: usage.model,
      effort: env.CLAUDE_ANALYSIS_EFFORT,
      maxTokens: env.CLAUDE_MAX_TOKENS,
      usage,
      cost,
      schemaValid: schemaParse.success,
      schemaIssues: schemaParse.success ? [] : schemaParse.error.issues,
      rawAnalysis: rawClone,
      validation: {
        isValid: validation.isValid,
        errors: validation.errors,
        warnings: validation.warnings,
      },
      validatedAnalysis: validation.analysis,
      evaluation,
      error: null,
    };
  } catch (error) {
    return {
      id: scenario.id,
      title: scenario.title,
      source: scenario.source,
      startedAt,
      finishedAt: new Date().toISOString(),
      error: {
        name: error?.name ?? 'Error',
        code: error?.code ?? null,
        message: error?.message ?? String(error),
      },
    };
  }
};

const main = async () => {
  const { runId, label } = parseArgs(process.argv.slice(2));
  const outDir = join(resultsRoot, runId);
  mkdirSync(outDir, { recursive: true });

  const promptHash = createHash('sha256')
    .update(MEETING_ANALYSIS_SYSTEM_PROMPT)
    .digest('hex');

  writeFileSync(
    join(outDir, 'prompt-snapshot.txt'),
    MEETING_ANALYSIS_SYSTEM_PROMPT,
    'utf8',
  );
  const schemaHash = createHash('sha256')
    .update(JSON.stringify(AnalysisSchema.toJSONSchema()))
    .digest('hex');

  writeFileSync(
    join(outDir, 'prompt-meta.json'),
    JSON.stringify(
      {
        hash: promptHash,
        schemaHash,
        model: env.CLAUDE_MODEL,
        effort: env.CLAUDE_ANALYSIS_EFFORT,
        maxTokens: env.CLAUDE_MAX_TOKENS,
        label,
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    'utf8',
  );

  const scenarios = loadScenarios();
  const scenarioResults = [];

  console.log(
    `Starting analyzer evaluation (${label}) runId=${runId} scenarios=${scenarios.length} model=${env.CLAUDE_MODEL} effort=${env.CLAUDE_ANALYSIS_EFFORT}`,
  );

  for (const scenario of scenarios) {
    console.log(`Running ${scenario.id}: ${scenario.title}`);
    const result = await runScenario(scenario);
    scenarioResults.push(result);
    writeFileSync(
      join(outDir, `${scenario.id}.json`),
      JSON.stringify(result, null, 2),
      'utf8',
    );
    if (result.error) {
      console.log(`  FAILED: ${result.error.code ?? result.error.name}`);
    } else {
      console.log(
        `  actions=${result.validatedAnalysis.actions.length} decisions=${result.validatedAnalysis.decisions.length} risks=${result.validatedAnalysis.risks.length} questions=${result.validatedAnalysis.openQuestions.length} tokens=${result.usage.totalTokens}`,
      );
    }
  }

  const aggregate = aggregateMetrics(scenarioResults);
  const report = {
    label,
    runId,
    createdAt: new Date().toISOString(),
    model: env.CLAUDE_MODEL,
    effort: env.CLAUDE_ANALYSIS_EFFORT,
    maxTokens: env.CLAUDE_MAX_TOKENS,
    promptHash,
    schemaHash,
    notes: {
      matching:
        'Counts, owners, literal deadlines, status, evidence substrings, and relationship links are scored deterministically. Summary/description wording is not exact-matched. Ambiguous semantic cases are listed in findings for manual review.',
      fixtures: 'All scenarios are synthetic (no canonical Ten Test Scenarios document in repo).',
    },
    aggregate,
    scenarios: scenarioResults.map((scenario) => ({
      id: scenario.id,
      title: scenario.title,
      error: scenario.error,
      schemaValid: scenario.schemaValid,
      validation: scenario.validation,
      evaluation: scenario.evaluation,
      usage: scenario.usage,
      cost: scenario.cost,
    })),
  };

  writeFileSync(
    join(outDir, `${label}-report.json`),
    JSON.stringify(report, null, 2),
    'utf8',
  );

  console.log(`Evaluation complete. Results: ${outDir}`);
  console.log(
    JSON.stringify(
      {
        actionF1: aggregate.action.f1,
        decisionF1: aggregate.decision.f1,
        riskF1: aggregate.risk.f1,
        openQuestionF1: aggregate.openQuestion.f1,
        apiFailures: aggregate.apiFailures,
        totalTokens: aggregate.totalTokens,
        estimatedCostUsd: aggregate.estimatedCostUsd,
      },
      null,
      2,
    ),
  );
};

main().catch((error) => {
  console.error('Evaluation failed:', error?.message ?? error);
  process.exitCode = 1;
});
