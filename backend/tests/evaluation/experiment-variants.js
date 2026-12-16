import { env } from "../../src/config/env.js";

/**
 * Experiment-only model variants. Does not change production defaults.
 */
export const EXPERIMENT_VARIANTS = {
  "sonnet-baseline": {
    id: "sonnet-baseline",
    label: "Sonnet baseline (historical comparison)",
    // Fixed Sonnet ID for historical comparisons; production default is Haiku.
    model: "claude-sonnet-5-5",
    effort: null,
    thinking: null,
    omitSamplingParams: false,
  },
  "haiku-medium": {
    id: "haiku-medium",
    label: "Haiku 5.5 Medium",
    model: "claude-haiku-5-5",
    effort: "medium",
    thinking: { type: "adaptive" },
    omitSamplingParams: true,
  },
  "haiku-high": {
    id: "haiku-high",
    label: "Haiku 5.5 High",
    model: "claude-haiku-5-5",
    effort: "high",
    thinking: { type: "adaptive" },
    omitSamplingParams: true,
  },
};

/**
 * Resolve a variant definition. Null model resolves to env.CLAUDE_MODEL.
 *
 * @param {keyof typeof EXPERIMENT_VARIANTS | string} variantId
 */
export const resolveExperimentVariant = (variantId) => {
  const base = EXPERIMENT_VARIANTS[variantId];
  if (!base) {
    throw new Error(
      `Unknown experiment variant "${variantId}". Expected one of: ${Object.keys(EXPERIMENT_VARIANTS).join(", ")}`,
    );
  }

  return {
    ...base,
    model: base.model ?? env.CLAUDE_MODEL,
    maxTokens: env.CLAUDE_MAX_TOKENS,
  };
};

/**
 * Build Messages API params for an experiment analyze call.
 * Preserves structured output format and merges effort when configured.
 *
 * @param {{
 *   model: string,
 *   maxTokens: number,
 *   system: string,
 *   transcript: string,
 *   format: unknown,
 *   effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max' | null,
 *   thinking?: { type: 'adaptive' } | null,
 *   omitSamplingParams?: boolean,
 * }} options
 */
export const buildAnalyzeRequestParams = ({
  model,
  maxTokens,
  system,
  transcript,
  format,
  effort = null,
  thinking = null,
  omitSamplingParams = false,
}) => {
  /** @type {Record<string, unknown>} */
  const outputConfig = {
    format,
  };

  if (effort != null) {
    outputConfig.effort = effort;
  }

  /** @type {Record<string, unknown>} */
  const params = {
    model,
    max_tokens: maxTokens,
    system,
    messages: [
      {
        role: "user",
        content: transcript,
      },
    ],
    output_config: outputConfig,
  };

  if (thinking != null) {
    params.thinking = thinking;
  }

  if (omitSamplingParams) {
    // Explicitly ensure unsupported Haiku 5.5 sampling knobs are absent.
    delete params.temperature;
    delete params.top_p;
    delete params.top_k;
  }

  // Guard: never use legacy extended-thinking budget_tokens for Haiku.
  if (
    params.thinking &&
    typeof params.thinking === "object" &&
    "budget_tokens" in /** @type {object} */ (params.thinking)
  ) {
    throw new Error(
      "Legacy budget_tokens thinking is not allowed in this experiment",
    );
  }

  return params;
};

/**
 * Assert experimental request shape for Haiku variants.
 *
 * @param {Record<string, unknown>} params
 */
export const assertHaikuRequestShape = (params) => {
  if (params.model !== "claude-haiku-5-5") {
    throw new Error(`Expected claude-haiku-5-5, got ${String(params.model)}`);
  }
  if (!params.output_config || typeof params.output_config !== "object") {
    throw new Error("output_config is required");
  }
  const outputConfig = /** @type {Record<string, unknown>} */ (
    params.output_config
  );
  if (!outputConfig.format) {
    throw new Error("output_config.format must be preserved");
  }
  if (
    !["medium", "high"].includes(/** @type {string} */ (outputConfig.effort))
  ) {
    throw new Error(`Unexpected effort: ${String(outputConfig.effort)}`);
  }
  if (Object.prototype.hasOwnProperty.call(params, "temperature")) {
    throw new Error("temperature must be omitted for Haiku 5.5");
  }
  if (Object.prototype.hasOwnProperty.call(params, "top_p")) {
    throw new Error("top_p must be omitted for Haiku 5.5");
  }
  if (Object.prototype.hasOwnProperty.call(params, "top_k")) {
    throw new Error("top_k must be omitted for Haiku 5.5");
  }
  const thinking = params.thinking;
  if (
    thinking &&
    typeof thinking === "object" &&
    "budget_tokens" in /** @type {object} */ (thinking)
  ) {
    throw new Error("budget_tokens must not be used");
  }
};
