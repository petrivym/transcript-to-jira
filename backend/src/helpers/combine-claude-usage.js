import {
  claudeCostEnvelope,
  resolveClaudeCostStatus,
  roundClaudeCostAmount,
} from './calculate-claude-cost.js';

/**
 * Sum two Claude usage snapshots for a combined totals object.
 * `model` is taken from the primary (main analysis) usage for backward compatibility.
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
 * }} primaryUsage
 * @param {{
 *   inputTokens: number,
 *   uncachedInputTokens: number,
 *   outputTokens: number,
 *   thinkingTokens?: number,
 *   cacheCreationInputTokens: number,
 *   cacheReadInputTokens: number,
 *   totalInputTokens: number,
 *   totalTokens: number,
 * }} secondaryUsage
 */
export const combineClaudeUsage = (primaryUsage, secondaryUsage) => ({
  model: primaryUsage.model,
  inputTokens: primaryUsage.inputTokens + secondaryUsage.inputTokens,
  uncachedInputTokens:
    primaryUsage.uncachedInputTokens + secondaryUsage.uncachedInputTokens,
  outputTokens: primaryUsage.outputTokens + secondaryUsage.outputTokens,
  thinkingTokens:
    (primaryUsage.thinkingTokens ?? 0) + (secondaryUsage.thinkingTokens ?? 0),
  cacheCreationInputTokens:
    primaryUsage.cacheCreationInputTokens +
    secondaryUsage.cacheCreationInputTokens,
  cacheReadInputTokens:
    primaryUsage.cacheReadInputTokens + secondaryUsage.cacheReadInputTokens,
  totalInputTokens:
    primaryUsage.totalInputTokens + secondaryUsage.totalInputTokens,
  totalTokens: primaryUsage.totalTokens + secondaryUsage.totalTokens,
});

/**
 * Combine estimated costs. Round once after summing unrounded stage amounts.
 * Total amount is null unless both stages are complete with finite amounts.
 *
 * @param {{
 *   amount: number | null,
 *   currency: 'USD',
 *   isEstimated: boolean,
 *   status?: 'complete' | 'incomplete' | 'unavailable',
 * }} primaryCost
 * @param {{
 *   amount: number | null,
 *   currency: 'USD',
 *   isEstimated: boolean,
 *   status?: 'complete' | 'incomplete' | 'unavailable',
 * }} secondaryCost
 */
export const combineClaudeCost = (primaryCost, secondaryCost) => {
  const primaryStatus = resolveClaudeCostStatus(primaryCost);
  const secondaryStatus = resolveClaudeCostStatus(secondaryCost);

  if (primaryStatus === 'unavailable' || secondaryStatus === 'unavailable') {
    return claudeCostEnvelope({ amount: null, status: 'unavailable' });
  }

  if (
    primaryStatus !== 'complete' ||
    secondaryStatus !== 'complete' ||
    primaryCost.amount == null ||
    secondaryCost.amount == null
  ) {
    return claudeCostEnvelope({ amount: null, status: 'incomplete' });
  }

  return claudeCostEnvelope({
    amount: roundClaudeCostAmount(primaryCost.amount + secondaryCost.amount),
    status: 'complete',
  });
};
