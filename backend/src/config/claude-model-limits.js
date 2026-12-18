/**
 * Known per-model token limits. Input context and output budget are separate:
 * `contextWindow` bounds input + output (including adaptive thinking) of one
 * request, `maxOutputTokens` bounds `max_tokens` alone.
 *
 * Unknown model IDs return null: callers must not guess limits for them.
 *
 * @typedef {{ contextWindow: number, maxOutputTokens: number }} ClaudeModelLimits
 * @type {Record<string, ClaudeModelLimits>}
 */
export const CLAUDE_MODEL_LIMITS = {
  'claude-haiku-5-5': {
    contextWindow: 1_000_000,
    maxOutputTokens: 128_000,
  },
};

/**
 * @param {string} modelId
 * @returns {ClaudeModelLimits | null}
 */
export const getClaudeModelLimits = (modelId) =>
  CLAUDE_MODEL_LIMITS[modelId] ?? null;