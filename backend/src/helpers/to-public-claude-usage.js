/**
 * Strip internal pricing helpers from usage before API responses.
 *
 * @param {{
 *   model: string,
 *   inputTokens: number,
 *   uncachedInputTokens: number,
 *   outputTokens: number,
 *   thinkingTokens?: number,
 *   cacheCreationInputTokens: number,
 *   cacheReadInputTokens: number,
 *   totalInputTokens: number,
 *   totalTokens: number,
 * }} usage
 */
export const toPublicClaudeUsage = (usage) => ({
  model: usage.model,
  inputTokens: usage.inputTokens,
  uncachedInputTokens: usage.uncachedInputTokens,
  outputTokens: usage.outputTokens,
  thinkingTokens: usage.thinkingTokens ?? 0,
  cacheCreationInputTokens: usage.cacheCreationInputTokens,
  cacheReadInputTokens: usage.cacheReadInputTokens,
  totalInputTokens: usage.totalInputTokens,
  totalTokens: usage.totalTokens,
});
