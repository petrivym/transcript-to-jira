/**
 * Anthropic API pricing by exact model ID (USD per 1,000,000 tokens).
 * Sources: https://platform.claude.com/docs/en/about-claude/pricing
 * Update this file when Anthropic changes prices or when adding models.
 */

/** @typedef {{
 *   inputPerMillion: number,
 *   outputPerMillion: number,
 *   cacheWrite5mPerMillion: number,
 *   cacheWrite1hPerMillion: number,
 *   cacheReadPerMillion: number,
 * }} ClaudeTokenPricing */

/** Prompt length (uncached + cache creation + cache read) above which Haiku 5.5 uses long-context rates. */
export const HAIKU_LONG_CONTEXT_INPUT_THRESHOLD = 100_000;

/** @type {Record<string, ClaudeTokenPricing | { standard: ClaudeTokenPricing, longContext: ClaudeTokenPricing }>} */
export const CLAUDE_MODEL_PRICING = {
  'claude-sonnet-5-5': {
    inputPerMillion: 2.0,
    outputPerMillion: 10.0,
    cacheWrite5mPerMillion: 2.5,
    cacheWrite1hPerMillion: 4.0,
    cacheReadPerMillion: 0.1,
  },
  'claude-haiku-5-5': {
    // Official Claude Haiku 5.5 pricing for prompts ≤100k tokens.
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
      cacheWrite5mPerMillion: 0.125,
      cacheWrite1hPerMillion: 0.2,
      cacheReadPerMillion: 0.01,
    },
    // Higher tier when total prompt input (including cache reads/writes) > 100k.
    longContext: {
      inputPerMillion: 0.5,
      outputPerMillion: 2.5,
      cacheWrite5mPerMillion: 0.625,
      cacheWrite1hPerMillion: 1.0,
      cacheReadPerMillion: 0.05,
    },
  },
};

/**
 * Resolve per-MTok rates for an exact Anthropic model ID.
 * Unknown IDs return null — callers must not fall back to another model's price.
 *
 * @param {string} modelId
 * @param {{ totalInputTokens?: number }} [options]
 * @returns {ClaudeTokenPricing | null}
 */
export const getClaudeModelPricing = (modelId, options = {}) => {
  if (typeof modelId !== 'string' || modelId.trim().length === 0) {
    return null;
  }

  const entry = CLAUDE_MODEL_PRICING[modelId];
  if (!entry) {
    return null;
  }

  if ('standard' in entry && 'longContext' in entry) {
    const totalInputTokens =
      typeof options.totalInputTokens === 'number' &&
      Number.isFinite(options.totalInputTokens)
        ? options.totalInputTokens
        : 0;

    return totalInputTokens > HAIKU_LONG_CONTEXT_INPUT_THRESHOLD
      ? entry.longContext
      : entry.standard;
  }

  return entry;
};
