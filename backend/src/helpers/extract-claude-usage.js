/**
 * @param {unknown} value
 * @returns {number}
 */
const toNonNegativeInt = (value) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }

  return Math.trunc(value);
};

/**
 * Normalize Claude `response.usage` into a stable usage object.
 *
 * @param {{
 *   model?: string,
 *   usage?: {
 *     input_tokens?: number,
 *     output_tokens?: number,
 *     cache_creation_input_tokens?: number | null,
 *     cache_read_input_tokens?: number | null,
 *     cache_creation?: {
 *       ephemeral_5m_input_tokens?: number,
 *       ephemeral_1h_input_tokens?: number,
 *     } | null,
 *   },
 * }} response
 * @param {string} fallbackModel
 */
export const extractClaudeUsage = (response, fallbackModel) => {
  const usage = response?.usage ?? {};
  const uncachedInputTokens = toNonNegativeInt(usage.input_tokens);
  const outputTokens = toNonNegativeInt(usage.output_tokens);
  const cacheCreationInputTokens = toNonNegativeInt(
    usage.cache_creation_input_tokens,
  );
  const cacheReadInputTokens = toNonNegativeInt(usage.cache_read_input_tokens);
  const cacheCreation = usage.cache_creation ?? null;
  const cacheCreationEphemeral5mInputTokens = toNonNegativeInt(
    cacheCreation?.ephemeral_5m_input_tokens,
  );
  const cacheCreationEphemeral1hInputTokens = toNonNegativeInt(
    cacheCreation?.ephemeral_1h_input_tokens,
  );

  const totalInputTokens =
    uncachedInputTokens + cacheCreationInputTokens + cacheReadInputTokens;
  const totalTokens = totalInputTokens + outputTokens;

  return {
    model:
      typeof response?.model === 'string' && response.model.trim().length > 0
        ? response.model
        : fallbackModel,
    inputTokens: totalInputTokens,
    uncachedInputTokens,
    outputTokens,
    cacheCreationInputTokens,
    cacheReadInputTokens,
    cacheCreationEphemeral5mInputTokens,
    cacheCreationEphemeral1hInputTokens,
    hasCacheCreationBreakdown: cacheCreation != null,
    totalInputTokens,
    totalTokens,
  };
};
