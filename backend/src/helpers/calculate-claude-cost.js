import { getClaudeModelPricing } from "../config/claude-pricing.js";
import { sumTotalInputTokens } from "./extract-claude-usage.js";

const TOKENS_PER_MILLION = 1_000_000;
const COST_DECIMAL_PLACES = 6;

/**
 * Round a cost amount for display / public API only.
 * Do not round intermediate line items before aggregation.
 *
 * @param {number} amount
 * @returns {number}
 */
export const roundClaudeCostAmount = (amount) => {
  const factor = 10 ** COST_DECIMAL_PLACES;
  return Math.round(amount * factor) / factor;
};

/**
 * @param {number} tokenCount
 * @param {number} ratePerMillion
 * @returns {number}
 */
const lineCost = (tokenCount, ratePerMillion) =>
  (tokenCount * ratePerMillion) / TOKENS_PER_MILLION;

/**
 * @param {{
 *   amount?: number | null,
 *   status?: 'complete' | 'incomplete' | 'unavailable',
 * }} cost
 * @returns {'complete' | 'incomplete' | 'unavailable'}
 */
export const resolveClaudeCostStatus = (cost) =>
  cost.status ?? (cost.amount == null ? "incomplete" : "complete");

/**
 * @param {{
 *   amount: number | null,
 *   status: 'complete' | 'incomplete' | 'unavailable',
 * }} options
 * @returns {{
 *   amount: number | null,
 *   currency: 'USD',
 *   isEstimated: true,
 *   status: 'complete' | 'incomplete' | 'unavailable',
 * }}
 */
export const claudeCostEnvelope = ({ amount, status }) => ({
  amount,
  currency: "USD",
  isEstimated: true,
  status,
});

/**
 * @param {'unavailable' | 'incomplete'} status
 */
const unresolvedCost = (status) => claudeCostEnvelope({ amount: null, status });

/**
 * @param {{
 *   cacheCreationInputTokens: number,
 *   cacheCreationEphemeral5mInputTokens: number,
 *   cacheCreationEphemeral1hInputTokens: number,
 *   hasCacheCreationBreakdown: boolean,
 * }} usage
 * @returns {boolean}
 */
const hasConsistentCacheCreationBreakdown = (usage) => {
  if (usage.cacheCreationInputTokens <= 0) {
    return true;
  }

  if (!usage.hasCacheCreationBreakdown) {
    return false;
  }

  const detailedSum =
    usage.cacheCreationEphemeral5mInputTokens +
    usage.cacheCreationEphemeral1hInputTokens;

  return detailedSum === usage.cacheCreationInputTokens;
};

/**
 * Estimate Claude API cost from token usage and model-specific pricing.
 * Returns an unrounded `amount` when complete so callers can aggregate
 * precisely and round once for display.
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
 *   totalInputTokens?: number,
 * }} usage
 * @returns {{
 *   amount: number | null,
 *   currency: 'USD',
 *   isEstimated: true,
 *   status: 'complete' | 'incomplete' | 'unavailable',
 * }}
 */
export const calculateClaudeCost = (usage) => {
  const totalInputTokens =
    typeof usage.totalInputTokens === "number"
      ? usage.totalInputTokens
      : sumTotalInputTokens(
          usage.uncachedInputTokens,
          usage.cacheCreationInputTokens,
          usage.cacheReadInputTokens,
        );

  const pricing = getClaudeModelPricing(usage.model, { totalInputTokens });
  if (!pricing) {
    console.warn(
      `[claude-cost] No pricing configuration for model ID "${usage.model}". Cost estimate unavailable.`,
    );
    return unresolvedCost("unavailable");
  }

  if (!hasConsistentCacheCreationBreakdown(usage)) {
    return unresolvedCost("incomplete");
  }

  const totalCost =
    lineCost(usage.uncachedInputTokens, pricing.inputPerMillion) +
    lineCost(
      usage.cacheCreationEphemeral5mInputTokens,
      pricing.cacheWrite5mPerMillion,
    ) +
    lineCost(
      usage.cacheCreationEphemeral1hInputTokens,
      pricing.cacheWrite1hPerMillion,
    ) +
    lineCost(usage.cacheReadInputTokens, pricing.cacheReadPerMillion) +
    lineCost(usage.outputTokens, pricing.outputPerMillion);

  if (!Number.isFinite(totalCost)) {
    return unresolvedCost("incomplete");
  }

  return claudeCostEnvelope({ amount: totalCost, status: "complete" });
};

/**
 * Round a complete cost estimate for public API / display.
 *
 * @param {ReturnType<typeof calculateClaudeCost>} cost
 * @returns {ReturnType<typeof calculateClaudeCost>}
 */
export const toPublicClaudeCost = (cost) => {
  if (cost.amount == null || cost.status !== "complete") {
    return claudeCostEnvelope({
      amount: null,
      status: cost.status ?? "incomplete",
    });
  }

  return claudeCostEnvelope({
    amount: roundClaudeCostAmount(cost.amount),
    status: "complete",
  });
};
