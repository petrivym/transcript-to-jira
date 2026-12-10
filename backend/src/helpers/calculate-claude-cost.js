import { getClaudeModelPricing } from '../config/claude-pricing.js';

const TOKENS_PER_MILLION = 1_000_000;
const COST_DECIMAL_PLACES = 6;

/**
 * @param {number} amount
 * @returns {number}
 */
const roundCost = (amount) => {
  const factor = 10 ** COST_DECIMAL_PLACES;
  return Math.round(amount * factor) / factor;
};

/**
 * @returns {{ amount: null, currency: 'USD', isEstimated: true }}
 */
const unavailableCost = () => ({
  amount: null,
  currency: 'USD',
  isEstimated: true,
});

/**
 * Estimate Claude API cost from token usage and configured model pricing.
 *
 * @param {{
 *   model: string,
 *   uncachedInputTokens: number,
 *   outputTokens: number,
 *   cacheCreationInputTokens: number,
 *   cacheReadInputTokens: number,
 *   cacheCreationEphemeral5mInputTokens: number,
 *   cacheCreationEphemeral1hInputTokens: number,
 *   hasCacheCreationBreakdown: boolean,
 * }} usage
 * @returns {{ amount: number | null, currency: 'USD', isEstimated: true }}
 */
export const calculateClaudeCost = (usage) => {
  const pricing = getClaudeModelPricing(usage.model);
  if (!pricing) {
    return unavailableCost();
  }

  const {
    uncachedInputTokens,
    outputTokens,
    cacheCreationInputTokens,
    cacheReadInputTokens,
    cacheCreationEphemeral5mInputTokens,
    cacheCreationEphemeral1hInputTokens,
    hasCacheCreationBreakdown,
  } = usage;

  if (cacheCreationInputTokens > 0) {
    if (!hasCacheCreationBreakdown) {
      return unavailableCost();
    }

    const detailedSum =
      cacheCreationEphemeral5mInputTokens +
      cacheCreationEphemeral1hInputTokens;

    if (detailedSum !== cacheCreationInputTokens) {
      return unavailableCost();
    }
  }

  const uncachedInputCost =
    (uncachedInputTokens * pricing.inputPerMillion) / TOKENS_PER_MILLION;
  const cacheWrite5mCost =
    (cacheCreationEphemeral5mInputTokens * pricing.cacheWrite5mPerMillion) /
    TOKENS_PER_MILLION;
  const cacheWrite1hCost =
    (cacheCreationEphemeral1hInputTokens * pricing.cacheWrite1hPerMillion) /
    TOKENS_PER_MILLION;
  const cacheReadCost =
    (cacheReadInputTokens * pricing.cacheReadPerMillion) / TOKENS_PER_MILLION;
  const outputCost =
    (outputTokens * pricing.outputPerMillion) / TOKENS_PER_MILLION;

  const totalCost =
    uncachedInputCost +
    cacheWrite5mCost +
    cacheWrite1hCost +
    cacheReadCost +
    outputCost;

  if (!Number.isFinite(totalCost)) {
    return unavailableCost();
  }

  return {
    amount: roundCost(totalCost),
    currency: 'USD',
    isEstimated: true,
  };
};
