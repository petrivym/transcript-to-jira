/**
 * One-shot real API smoke: RR-01 through full processTranscriptInput pipeline.
 * Captures analysis stop_reason from the live Anthropic parse call (no retry).
 * Billable — do not re-run automatically.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { anthropic } from "../src/config/anthropic.js";
import { env } from "../src/config/env.js";
import { processTranscriptInput } from "../src/services/meeting-analysis.service.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(
  __dirname,
  "../tests/fixtures/analyzer-regression/RR-01-release-readiness-review.json",
);

const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
const transcript = fixture.transcript ?? fixture.input?.transcript;

if (typeof transcript !== "string" || transcript.trim().length === 0) {
  throw new Error("RR-01 fixture missing transcript");
}

/** @type {{ stop_reason?: string, output_tokens?: number, thinking_tokens?: number } | null} */
let analysisCallMeta = null;

const originalParse = anthropic.messages.parse.bind(anthropic.messages);
anthropic.messages.parse = async (params, ...rest) => {
  const response = await originalParse(params, ...rest);
  const isMainAnalysis =
    params?.thinking?.type === "adaptive" ||
    params?.output_config?.effort != null;
  if (isMainAnalysis) {
    analysisCallMeta = {
      stop_reason: response.stop_reason,
      output_tokens: response.usage?.output_tokens,
      thinking_tokens:
        response.usage?.output_tokens_details?.reasoning_tokens ??
        response.usage?.thinking_tokens ??
        null,
      max_tokens: params.max_tokens,
      model: params.model,
      effort: params.output_config?.effort ?? null,
    };
  }
  return response;
};

console.log(
  JSON.stringify(
    {
      phase: "start",
      model: env.CLAUDE_MODEL,
      effort: env.CLAUDE_ANALYSIS_EFFORT,
      maxTokens: env.CLAUDE_MAX_TOKENS,
      preValidationModel: env.CLAUDE_PREVALIDATION_MODEL,
      preValidationMaxTokens: env.CLAUDE_PREVALIDATION_MAX_TOKENS,
      fixture: "RR-01",
    },
    null,
    2,
  ),
);

const started = Date.now();
const result = await processTranscriptInput({
  transcript,
  source: "text",
});
const latencyMs = Date.now() - started;

const summary = {
  phase: "complete",
  latencyMs,
  success: result.success,
  maxTokensConfigured: env.CLAUDE_MAX_TOKENS,
  analysisCall: analysisCallMeta,
  modelInfo: result.data.modelInfo,
  preValidation: result.data.preValidation,
  validation: {
    isValid: result.data.validation.isValid,
    errors: result.data.validation.errors,
    warnings: result.data.validation.warnings,
  },
  counts: {
    actions: result.data.analysis.actions.length,
    decisions: result.data.analysis.decisions.length,
    risks: result.data.analysis.risks.length,
    openQuestions: result.data.analysis.openQuestions.length,
  },
  actionOwners: result.data.analysis.actions.map((a) => ({
    id: a.id,
    ownerName: a.ownerName,
    dueDateText: a.dueDateText,
    status: a.status,
    summary: a.summary,
  })),
  decisionSummaries: result.data.analysis.decisions.map((d) => d.summary),
  riskDescriptions: result.data.analysis.risks.map((r) => r.description),
  openQuestions: result.data.analysis.openQuestions.map((q) => q.question),
  usage: result.data.usage,
  cost: result.data.cost,
  usageBreakdown: {
    preValidation: result.data.usageBreakdown?.preValidation,
    analysis: result.data.usageBreakdown?.analysis,
  },
};

console.log(JSON.stringify(summary, null, 2));

if (analysisCallMeta?.stop_reason === "max_tokens") {
  process.exitCode = 1;
  throw new Error("Analysis stop_reason is max_tokens");
}

if (result.data.analysis == null) {
  process.exitCode = 1;
  throw new Error("Missing parsed analysis");
}
