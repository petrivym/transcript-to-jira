/**
 * Anthropic API pricing by exact model ID (USD per 1,000,000 tokens).
 * Update this file when Anthropic changes prices or when adding models.
 */
export const CLAUDE_MODEL_PRICING = {
  'claude-sonnet-5-5': {
    inputPerMillion: 2.0,
    outputPerMillion: 10.0,
    cacheWrite5mPerMillion: 2.5,
    cacheWrite1hPerMillion: 4.0,
    cacheReadPerMillion: 0.1,
  },
};

/**
 * @param {string} modelId
 * @returns {typeof CLAUDE_MODEL_PRICING[string] | null}
 */
export const getClaudeModelPricing = (modelId) => {
  if (typeof modelId !== 'string' || modelId.trim().length === 0) {
    return null;
  }

  return CLAUDE_MODEL_PRICING[modelId] ?? null;
};
