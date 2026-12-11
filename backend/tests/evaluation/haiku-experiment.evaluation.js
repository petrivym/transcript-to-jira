/**
 * Haiku 5.5 vs Sonnet meeting-analyzer experiment.
 * Isolated from production defaults. Bypasses Haiku pre-validation gate.
 *
 * Usage:
 *   npm run evaluate:haiku-experiment -- --variant=sonnet-baseline
 *   npm run evaluate:haiku-experiment -- --variant=haiku-medium
 *   npm run evaluate:haiku-experiment -- --variant=haiku-high
 *   npm run evaluate:haiku-experiment -- --variant=all --run-id=haiku-5-5-experiment
 */

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readFileSync as readPkg } from "node:fs";

import { env } from "../../src/config/env.js";
import { MEETING_ANALYSIS_SYSTEM_PROMPT } from "../../src/prompts/meeting-analysis.prompt.js";
import { AnalysisSchema } from "../../src/schemas/analysis.schema.js";
import { normalizeTranscript } from "../../src/services/transcript-normalization.service.js";
import { validateAnalysisBusinessRules } from "../../src/validators/analysis-business.validator.js";
import { analyzeTranscriptForExperiment } from "./analyze-transcript-experiment.js";
import {
  EXPERIMENT_VARIANTS,
  resolveExperimentVariant,
} from "./experiment-variants.js";
import { aggregateMetrics, evaluateScenario } from "./scoring.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "../fixtures/analyzer-benchmark");
const resultsRoot = join(__dirname, "../results/haiku-5-5-experiment");

const parseArgs = (argv) => {
  const args = {
    runId: "haiku-5-5-experiment",
    variant: "all",
  };
  for (const arg of argv) {
    if (arg.startsWith("--run-id=")) {
      args.runId = arg.slice("--run-id=".length);
    } else if (arg.startsWith("--variant=")) {
      args.variant = arg.slice("--variant=".length);
    }
  }
  return args;
};

const loadScenarios = () =>
  readdirSync(fixturesDir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(fixturesDir, name), "utf8")));

const schemaSource = readFileSync(
  join(__dirname, "../../src/schemas/analysis.schema.js"),
  "utf8",
);
const schemaHash = createHash("sha256").update(schemaSource).digest("hex");

const promptHash = createHash("sha256")
  .update(MEETING_ANALYSIS_SYSTEM_PROMPT)
  .digest("hex");

const runScenario = async (scenario, variant) => {
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();
  try {
    const transcript = normalizeTranscript(scenario.transcript);
    const result = await analyzeTranscriptForExperiment(transcript, variant);
    const rawClone = structuredClone(result.analysis);
    const schemaParse = AnalysisSchema.safeParse(result.analysis);
    const validation = validateAnalysisBusinessRules(
      transcript,
      result.analysis,
    );
    const evaluation = evaluateScenario(
      scenario.expected,
      validation.analysis,
      transcript,
    );

    return {
      id: scenario.id,
      title: scenario.title,
      source: scenario.source,
      variantId: variant.id,
      startedAt,
      finishedAt: new Date().toISOString(),
      latencyMs: result.latencyMs ?? Date.now() - startedMs,
      model: result.usage.model,
      effort: variant.effort,
      maxTokens: variant.maxTokens,
      stopReason: result.stopReason,
      contentBlockTypes: result.contentBlockTypes,
      thinkingTokens: result.thinkingTokens,
      requestParams: result.requestParams,
      usage: result.usage,
      cost: result.cost,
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
      variantId: variant.id,
      startedAt,
      finishedAt: new Date().toISOString(),
      latencyMs: error?.latencyMs ?? Date.now() - startedMs,
      effort: variant.effort,
      model: variant.model,
      error: {
        name: error?.name ?? "Error",
        code: error?.code ?? null,
        message: error?.message ?? String(error),
        statusCode: error?.statusCode ?? null,
      },
    };
  }
};

const summarizeVariant = (scenarioResults) => {
  const aggregate = aggregateMetrics(scenarioResults);
  const latencies = scenarioResults
    .map((scenario) => scenario.latencyMs)
    .filter((value) => typeof value === "number");
  const avgLatencyMs =
    latencies.length === 0
      ? null
      : Number(
          (
            latencies.reduce((sum, value) => sum + value, 0) / latencies.length
          ).toFixed(1),
        );

  const refusals = scenarioResults.filter(
    (scenario) => scenario.error?.code === "CLAUDE_REFUSAL",
  ).length;
  const truncated = scenarioResults.filter(
    (scenario) => scenario.error?.code === "CLAUDE_MAX_TOKENS",
  ).length;
  const schemaFailures = scenarioResults.filter(
    (scenario) => scenario.error == null && scenario.schemaValid === false,
  ).length;

  return {
    aggregate,
    avgLatencyMs,
    totalLatencyMs: latencies.reduce((sum, value) => sum + value, 0),
    refusals,
    truncated,
    schemaFailures,
    avgCostPerTranscript:
      aggregate.estimatedCostUsd == null
        ? null
        : Number(
            (
              aggregate.estimatedCostUsd / Math.max(aggregate.requests, 1)
            ).toFixed(6),
          ),
  };
};

const runVariant = async (variantId, runDir) => {
  const variant = resolveExperimentVariant(variantId);
  const outDir = join(runDir, variant.id);
  mkdirSync(outDir, { recursive: true });

  writeFileSync(
    join(outDir, "prompt-snapshot.txt"),
    MEETING_ANALYSIS_SYSTEM_PROMPT,
    "utf8",
  );
  writeFileSync(
    join(outDir, "variant-meta.json"),
    JSON.stringify(
      {
        ...variant,
        promptHash,
        schemaHash,
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    "utf8",
  );

  const scenarios = loadScenarios();
  const scenarioResults = [];

  console.log(
    `\n=== Variant ${variant.id} model=${variant.model} effort=${variant.effort ?? "n/a"} scenarios=${scenarios.length} ===`,
  );

  for (const scenario of scenarios) {
    console.log(`Running ${scenario.id}: ${scenario.title}`);
    const result = await runScenario(scenario, variant);
    scenarioResults.push(result);
    writeFileSync(
      join(outDir, `${scenario.id}.json`),
      JSON.stringify(result, null, 2),
      "utf8",
    );
    if (result.error) {
      console.log(
        `  FAILED: ${result.error.code ?? result.error.name} (${result.latencyMs}ms)`,
      );
    } else {
      console.log(
        `  a=${result.validatedAnalysis.actions.length} d=${result.validatedAnalysis.decisions.length} r=${result.validatedAnalysis.risks.length} q=${result.validatedAnalysis.openQuestions.length} tokens=${result.usage.totalTokens} latency=${result.latencyMs}ms cost=${result.cost.amount}`,
      );
    }
  }

  const summary = summarizeVariant(scenarioResults);
  const report = {
    variantId: variant.id,
    label: variant.label,
    model: variant.model,
    effort: variant.effort,
    promptHash,
    schemaHash,
    createdAt: new Date().toISOString(),
    summary,
    scenarios: scenarioResults.map((scenario) => ({
      id: scenario.id,
      title: scenario.title,
      error: scenario.error,
      schemaValid: scenario.schemaValid,
      validation: scenario.validation,
      evaluation: scenario.evaluation,
      usage: scenario.usage,
      cost: scenario.cost,
      latencyMs: scenario.latencyMs,
      stopReason: scenario.stopReason,
      thinkingTokens: scenario.thinkingTokens,
      contentBlockTypes: scenario.contentBlockTypes,
    })),
  };

  writeFileSync(
    join(outDir, `${variant.id}-report.json`),
    JSON.stringify(report, null, 2),
    "utf8",
  );

  return report;
};

const pctChange = (baseline, candidate) => {
  if (baseline == null || candidate == null || baseline === 0) {
    return null;
  }
  return Number((((candidate - baseline) / baseline) * 100).toFixed(1));
};

const buildComparisonMarkdown = (runId, reports, sdkVersion) => {
  const byId = Object.fromEntries(
    reports.map((report) => [report.variantId, report]),
  );
  const sonnet = byId["sonnet-baseline"];
  const medium = byId["haiku-medium"];
  const high = byId["haiku-high"];

  const row = (label, pick) =>
    `| ${label} | ${pick(sonnet) ?? "—"} | ${pick(medium) ?? "—"} | ${pick(high) ?? "—"} |`;

  const f1 = (report, key) => report?.summary?.aggregate?.[key]?.f1 ?? null;
  const metric = (report, key) => report?.summary?.aggregate?.[key] ?? null;

  const lines = [
    "# Haiku 5.5 vs Sonnet Meeting Analyzer Experiment",
    "",
    "## A. Experiment configuration",
    "",
    `- **Date:** ${new Date().toISOString()}`,
    `- **Run ID:** \`${runId}\``,
    `- **SDK version:** \`@anthropic-ai/sdk@${sdkVersion}\``,
    `- **Production model (unchanged):** \`${env.CLAUDE_MODEL}\``,
    `- **Prompt hash:** \`${promptHash}\``,
    `- **Schema hash:** \`${schemaHash}\``,
    `- **Dataset:** MAT-01 fixtures TS-01…TS-10 (\`backend/tests/fixtures/analyzer-benchmark/\`)`,
    `- **Pre-validation:** bypassed (direct analyzer call for all variants)`,
    `- **Prompt / AnalysisSchema / Business Validator:** unchanged from production`,
    "",
    "### Variants",
    "",
    `| Variant | Model ID | Effort | Thinking | Sampling params |`,
    `|---|---|---|---|---|`,
    `| Sonnet baseline | \`${sonnet?.model ?? env.CLAUDE_MODEL}\` | (production default / omitted) | production default | production defaults preserved |`,
    `| Haiku Medium | \`claude-haiku-5-5\` | \`medium\` | \`adaptive\` | omitted (\`temperature\`/\`top_p\`/\`top_k\`) |`,
    `| Haiku High | \`claude-haiku-5-5\` | \`high\` | \`adaptive\` | omitted (\`temperature\`/\`top_p\`/\`top_k\`) |`,
    "",
    "Pricing used for estimates (official Claude API, prompts ≤100k):",
    "",
    "- Sonnet 5.5: $2 / $10 per MTok (input/output)",
    "- Haiku 5.5: $0.10 / $0.50 per MTok (input/output)",
    "",
    "## B. Comparative results",
    "",
    "| Metric | Sonnet | Haiku Medium | Haiku High |",
    "|---|---:|---:|---:|",
    row("Actions F1", (r) => f1(r, "action")),
    row("Decisions F1", (r) => f1(r, "decision")),
    row("Risks F1", (r) => f1(r, "risk")),
    row("Open Questions F1", (r) => f1(r, "openQuestion")),
    row("Owner accuracy", (r) => metric(r, "ownerAccuracy")),
    row("Due date accuracy", (r) => metric(r, "deadlineAccuracy")),
    row("Evidence accuracy", (r) => metric(r, "evidenceAccuracy")),
    row("Relationship accuracy", (r) => metric(r, "relationshipAccuracy")),
    row("Schema success rate", (r) =>
      r
        ? Number(
            (
              1 -
              (r.summary.schemaFailures + r.summary.aggregate.apiFailures) /
                Math.max(r.summary.aggregate.requests, 1)
            ).toFixed(3),
          )
        : null,
    ),
    row(
      "Validator error scenarios",
      (r) => r?.summary?.aggregate?.validatorErrorScenarios ?? null,
    ),
    row("Average latency (ms)", (r) => r?.summary?.avgLatencyMs ?? null),
    row(
      "Average cost / transcript (USD)",
      (r) => r?.summary?.avgCostPerTranscript ?? null,
    ),
    row(
      "Total cost (USD)",
      (r) => r?.summary?.aggregate?.estimatedCostUsd ?? null,
    ),
    row("Total tokens", (r) => r?.summary?.aggregate?.totalTokens ?? null),
    row("API failures", (r) => r?.summary?.aggregate?.apiFailures ?? null),
    row("Refusals", (r) => r?.summary?.refusals ?? null),
    row("Truncations (max_tokens)", (r) => r?.summary?.truncated ?? null),
    "",
    "### Cost vs Sonnet",
    "",
  ];

  for (const candidate of [medium, high]) {
    if (!sonnet || !candidate) continue;
    const sonnetCost = sonnet.summary.aggregate.estimatedCostUsd;
    const candidateCost = candidate.summary.aggregate.estimatedCostUsd;
    const deltaPct = pctChange(sonnetCost, candidateCost);
    lines.push(
      `- **${candidate.variantId}:** total $${candidateCost} vs Sonnet $${sonnetCost} (${deltaPct == null ? "n/a" : `${deltaPct}%`})`,
    );
  }

  lines.push("", "## C. Error analysis", "");

  const compareScenario = (id) => {
    const s = sonnet?.scenarios?.find((item) => item.id === id);
    const m = medium?.scenarios?.find((item) => item.id === id);
    const h = high?.scenarios?.find((item) => item.id === id);
    return { s, m, h };
  };

  const findings = [];
  for (const id of (sonnet?.scenarios ?? []).map((item) => item.id)) {
    const { s, m, h } = compareScenario(id);
    if (!s || s.error) continue;

    for (const [label, other] of [
      ["Haiku Medium", m],
      ["Haiku High", h],
    ]) {
      if (!other || other.error) {
        findings.push(
          `- **${id} / ${label}:** API/error \`${other?.error?.code ?? other?.error?.name ?? "missing"}\` while Sonnet succeeded.`,
        );
        continue;
      }

      const sonnetFp =
        (s.evaluation?.matching?.actions?.falsePositives ?? 0) +
        (s.evaluation?.matching?.decisions?.falsePositives ?? 0) +
        (s.evaluation?.matching?.risks?.falsePositives ?? 0) +
        (s.evaluation?.matching?.openQuestions?.falsePositives ?? 0);
      const otherFp =
        (other.evaluation?.matching?.actions?.falsePositives ?? 0) +
        (other.evaluation?.matching?.decisions?.falsePositives ?? 0) +
        (other.evaluation?.matching?.risks?.falsePositives ?? 0) +
        (other.evaluation?.matching?.openQuestions?.falsePositives ?? 0);
      const sonnetFn =
        (s.evaluation?.matching?.actions?.falseNegatives ?? 0) +
        (s.evaluation?.matching?.decisions?.falseNegatives ?? 0) +
        (s.evaluation?.matching?.risks?.falseNegatives ?? 0) +
        (s.evaluation?.matching?.openQuestions?.falseNegatives ?? 0);
      const otherFn =
        (other.evaluation?.matching?.actions?.falseNegatives ?? 0) +
        (other.evaluation?.matching?.decisions?.falseNegatives ?? 0) +
        (other.evaluation?.matching?.risks?.falseNegatives ?? 0) +
        (other.evaluation?.matching?.openQuestions?.falseNegatives ?? 0);

      if (otherFn > sonnetFn) {
        findings.push(
          `- **${id} / ${label}:** more false negatives than Sonnet (FN ${otherFn} vs ${sonnetFn}) — missed items.`,
        );
      }
      if (otherFp > sonnetFp) {
        findings.push(
          `- **${id} / ${label}:** more false positives than Sonnet (FP ${otherFp} vs ${sonnetFp}) — possible hallucination / over-extraction.`,
        );
      }
      if (
        (s.evaluation?.ownerAccuracy ?? 1) >
        (other.evaluation?.ownerAccuracy ?? 1)
      ) {
        findings.push(
          `- **${id} / ${label}:** weaker owner accuracy (${other.evaluation?.ownerAccuracy} vs Sonnet ${s.evaluation?.ownerAccuracy}).`,
        );
      }
      if (
        (s.evaluation?.deadlineAccuracy ?? 1) >
        (other.evaluation?.deadlineAccuracy ?? 1)
      ) {
        findings.push(
          `- **${id} / ${label}:** weaker deadline accuracy (${other.evaluation?.deadlineAccuracy} vs Sonnet ${s.evaluation?.deadlineAccuracy}).`,
        );
      }
      if (
        (s.evaluation?.evidenceAccuracy ?? 1) >
        (other.evaluation?.evidenceAccuracy ?? 1)
      ) {
        findings.push(
          `- **${id} / ${label}:** weaker evidence accuracy (${other.evaluation?.evidenceAccuracy} vs Sonnet ${s.evaluation?.evidenceAccuracy}).`,
        );
      }
      if (
        (s.evaluation?.relationshipAccuracy ?? 1) >
        (other.evaluation?.relationshipAccuracy ?? 1)
      ) {
        findings.push(
          `- **${id} / ${label}:** weaker relationship accuracy (${other.evaluation?.relationshipAccuracy} vs Sonnet ${s.evaluation?.relationshipAccuracy}).`,
        );
      }
    }

    if (m && h && !m.error && !h.error) {
      const mFn =
        (m.evaluation?.matching?.actions?.falseNegatives ?? 0) +
        (m.evaluation?.matching?.decisions?.falseNegatives ?? 0) +
        (m.evaluation?.matching?.risks?.falseNegatives ?? 0) +
        (m.evaluation?.matching?.openQuestions?.falseNegatives ?? 0);
      const hFn =
        (h.evaluation?.matching?.actions?.falseNegatives ?? 0) +
        (h.evaluation?.matching?.decisions?.falseNegatives ?? 0) +
        (h.evaluation?.matching?.risks?.falseNegatives ?? 0) +
        (h.evaluation?.matching?.openQuestions?.falseNegatives ?? 0);
      if (hFn < mFn) {
        findings.push(
          `- **${id}:** High effort reduced false negatives vs Medium (${hFn} vs ${mFn}).`,
        );
      } else if (hFn > mFn) {
        findings.push(
          `- **${id}:** High effort did not improve false negatives vs Medium (${hFn} vs ${mFn}).`,
        );
      }
    }
  }

  if (findings.length === 0) {
    lines.push(
      "No automated quality regressions detected against Sonnet on the scored MAT-01 fixtures (all variants matched Sonnet F1/owner/deadline/evidence/relationship aggregates where available).",
    );
  } else {
    lines.push(...findings);
  }

  lines.push("", "## D. Recommendation", "");

  const sonnetActionF1 = f1(sonnet, "action");
  const highActionF1 = f1(high, "action");
  const mediumActionF1 = f1(medium, "action");
  const allPass =
    sonnet &&
    medium &&
    high &&
    sonnet.summary.aggregate.apiFailures === 0 &&
    medium.summary.aggregate.apiFailures === 0 &&
    high.summary.aggregate.apiFailures === 0;

  let recommendation =
    "Sonnet remains the better option for the current requirements.";
  if (
    allPass &&
    highActionF1 != null &&
    sonnetActionF1 != null &&
    highActionF1 >= sonnetActionF1 &&
    f1(high, "decision") >= f1(sonnet, "decision") &&
    f1(high, "risk") >= f1(sonnet, "risk") &&
    f1(high, "openQuestion") >= f1(sonnet, "openQuestion")
  ) {
    if (
      mediumActionF1 >= sonnetActionF1 &&
      f1(medium, "decision") >= f1(sonnet, "decision") &&
      f1(medium, "risk") >= f1(sonnet, "risk") &&
      f1(medium, "openQuestion") >= f1(sonnet, "openQuestion")
    ) {
      recommendation =
        "Haiku Medium is sufficient and more economical on this dataset (matched Sonnet quality at lower cost).";
    } else {
      recommendation =
        "Haiku High is a suitable lower-cost candidate on this dataset (matched Sonnet quality; Medium lagged on at least one category).";
    }
  } else if (allPass) {
    recommendation =
      "Haiku requires prompt optimization before adoption (quality below Sonnet on one or more categories).";
  } else {
    recommendation =
      "Incomplete or failed runs — do not migrate; re-run after resolving API/errors.";
  }

  lines.push(recommendation);
  lines.push("");
  lines.push(
    "This recommendation is experimental only. **Production default model was not changed.**",
  );
  lines.push("");
  lines.push("## E. Follow-up opportunities");
  lines.push("");
  lines.push(
    "- If Haiku lags on ambiguous ownership / suggestion-vs-commitment, consider a Haiku-specific prompting follow-up (separate experiment; do not mix with this fair model comparison).",
  );
  lines.push(
    "- Re-test `xhigh` only if High underperforms and cost headroom remains acceptable.",
  );
  lines.push(
    "- Optionally score supplementary SUP-01…SUP-04 fixtures after establishing reviewed golden outputs.",
  );
  lines.push(
    "- Consider UI display of `usageBreakdown` if Haiku is later adopted behind the existing pre-validation gate.",
  );
  lines.push("");

  return lines.join("\n");
};

const main = async () => {
  const { runId, variant } = parseArgs(process.argv.slice(2));
  const runDir = join(resultsRoot, runId);
  mkdirSync(runDir, { recursive: true });

  const sdkPackage = JSON.parse(
    readPkg(
      join(__dirname, "../../node_modules/@anthropic-ai/sdk/package.json"),
      "utf8",
    ),
  );

  if (!env.ANTHROPIC_API_KEY) {
    console.error(
      "ANTHROPIC_API_KEY is missing; real-model experiment cannot run.",
    );
    process.exitCode = 1;
    return;
  }

  const variantIds =
    variant === "all" ? Object.keys(EXPERIMENT_VARIANTS) : [variant];

  writeFileSync(
    join(runDir, "run-meta.json"),
    JSON.stringify(
      {
        runId,
        createdAt: new Date().toISOString(),
        sdkVersion: sdkPackage.version,
        productionModel: env.CLAUDE_MODEL,
        productionMaxTokens: env.CLAUDE_MAX_TOKENS,
        promptHash,
        schemaHash,
        variants: variantIds,
        notes:
          "Experiment only. Production CLAUDE_MODEL was not modified. Pre-validation bypassed.",
      },
      null,
      2,
    ),
    "utf8",
  );

  const reports = [];
  for (const variantId of variantIds) {
    const report = await runVariant(variantId, runDir);
    reports.push(report);
  }

  if (variantIds.includes("sonnet-baseline") && reports.length >= 1) {
    const markdown = buildComparisonMarkdown(
      runId,
      reports,
      sdkPackage.version,
    );
    writeFileSync(join(runDir, "comparison-report.md"), markdown, "utf8");
    writeFileSync(
      join(runDir, "comparison-summary.json"),
      JSON.stringify(
        {
          runId,
          reports: reports.map((r) => ({
            variantId: r.variantId,
            model: r.model,
            effort: r.effort,
            summary: r.summary,
          })),
        },
        null,
        2,
      ),
      "utf8",
    );
    console.log(`\nComparison report: ${join(runDir, "comparison-report.md")}`);
  }

  console.log(`\nExperiment complete. Results: ${runDir}`);
};

main().catch((error) => {
  console.error("Experiment failed:", error?.message ?? error);
  process.exitCode = 1;
});
