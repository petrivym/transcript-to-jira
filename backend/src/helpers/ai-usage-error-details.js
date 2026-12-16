import { toPublicClaudeCost } from './calculate-claude-cost.js';
import {
  combineClaudeCost,
  combineClaudeUsage,
} from './combine-claude-usage.js';

/**
 * Normalize a stage cost to the public API shape when present.
 *
 * @param {object | null | undefined} cost
 */
const publicCostOrNull = (cost) =>
  cost == null ? null : toPublicClaudeCost(cost);

/**
 * Build optional API error metadata from completed AI stages.
 * Omits fields when no usable usage exists. Never invents tokens or $0.
 *
 * @param {{
 *   preValidation?: {
 *     usage: object | null,
 *     cost: object | null,
 *     status?: 'valid' | 'invalid' | 'uncertain',
 *     reason?: string | null,
 *   } | null,
 *   analysis?: {
 *     usage: object | null,
 *     cost: object | null,
 *   } | null,
 * }} stages
 * @returns {Record<string, unknown>}
 */
export const buildAiUsageErrorDetails = ({
  preValidation = null,
  analysis = null,
} = {}) => {
  const preUsage = preValidation?.usage ?? null;
  const preCostRaw = preValidation?.cost ?? null;
  const analysisUsage = analysis?.usage ?? null;
  const analysisCostRaw = analysis?.cost ?? null;

  const preCost = publicCostOrNull(preCostRaw);
  const analysisCost = publicCostOrNull(analysisCostRaw);

  /** @type {Record<string, unknown>} */
  const details = {};

  if (preUsage != null && analysisUsage != null) {
    details.usage = combineClaudeUsage(analysisUsage, preUsage);
    details.cost = combineClaudeCost(
      analysisCostRaw ?? { amount: null, status: 'incomplete' },
      preCostRaw ?? { amount: null, status: 'incomplete' },
    );
  } else if (preUsage != null) {
    details.usage = preUsage;
    if (preCost != null) {
      details.cost = preCost;
    }
  } else if (analysisUsage != null) {
    details.usage = analysisUsage;
    if (analysisCost != null) {
      details.cost = analysisCost;
    }
  }

  if (preUsage != null || analysisUsage != null) {
    details.usageBreakdown = {
      preValidation: preUsage,
      analysis: analysisUsage,
    };
    details.costBreakdown = {
      preValidation: preCost,
      analysis: analysisCost,
    };
  }

  if (preValidation?.status != null) {
    details.preValidation = {
      status: preValidation.status,
      reason: preValidation.reason ?? null,
    };
  }

  return details;
};

/**
 * Attach prior Haiku stage data onto an analysis-stage AppError's details.
 * Analysis-stage details (when present) are treated as analysis-only usage/cost.
 *
 * @param {Record<string, unknown> | undefined | null} existingDetails
 * @param {{
 *   usage: object | null,
 *   cost: object | null,
 *   status: 'valid' | 'invalid' | 'uncertain',
 *   reason: string | null,
 * }} preValidation
 */
export const mergeAiUsageErrorDetails = (existingDetails, preValidation) => {
  const analysisUsage =
    existingDetails?.usageBreakdown &&
    typeof existingDetails.usageBreakdown === 'object'
      ? (existingDetails.usageBreakdown.analysis ?? null)
      : (existingDetails?.usage ?? null);
  const analysisCost =
    existingDetails?.costBreakdown &&
    typeof existingDetails.costBreakdown === 'object'
      ? (existingDetails.costBreakdown.analysis ?? null)
      : (existingDetails?.cost ?? null);

  return buildAiUsageErrorDetails({
    preValidation,
    analysis:
      analysisUsage != null || analysisCost != null
        ? { usage: analysisUsage, cost: analysisCost }
        : null,
  });
};
