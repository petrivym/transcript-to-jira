import { ERROR_CODES } from '../constants/errors.js';
import { createAppError } from '../errors/app-error.js';
import {
  calculateClaudeCost,
  toPublicClaudeCost,
} from './calculate-claude-cost.js';
import { extractClaudeUsage } from './extract-claude-usage.js';
import { toPublicClaudeUsage } from './to-public-claude-usage.js';

/**
 * True when the Anthropic response includes usable usage fields.
 *
 * @param {unknown} response
 * @returns {boolean}
 */
export const hasUsableClaudeUsage = (response) => {
  if (response == null || typeof response !== 'object') {
    return false;
  }

  const usage = /** @type {{ usage?: unknown }} */ (response).usage;
  if (usage == null || typeof usage !== 'object') {
    return false;
  }

  const record = /** @type {Record<string, unknown>} */ (usage);
  return (
    typeof record.input_tokens === 'number' ||
    typeof record.output_tokens === 'number'
  );
};

/**
 * Throw the same AppErrors used by production analyzers when a structured
 * parse response is unusable. Optional details preserve usage/cost metadata.
 *
 * @param {{ stop_reason?: string | null, parsed_output?: unknown }} response
 * @param {Record<string, unknown>} [details]
 */
export const assertClaudeStructuredParseSucceeded = (response, details) => {
  if (response.stop_reason === 'refusal') {
    throw createAppError(
      ERROR_CODES.CLAUDE_REFUSAL,
      undefined,
      undefined,
      details,
    );
  }

  if (response.stop_reason === 'max_tokens') {
    throw createAppError(
      ERROR_CODES.CLAUDE_MAX_TOKENS,
      undefined,
      undefined,
      details,
    );
  }

  if (response.parsed_output == null) {
    throw createAppError(
      ERROR_CODES.CLAUDE_PARSE_ERROR,
      undefined,
      undefined,
      details,
    );
  }
};

/**
 * Extract usage and estimate cost when Anthropic returned usable usage data.
 * Production stages leave cost unrounded for later aggregation; experiments
 * may round immediately for display/report persistence.
 *
 * @param {unknown} response
 * @param {string} fallbackModel
 * @param {{ roundCost?: boolean }} [options]
 * @returns {{
 *   usageInternal: ReturnType<typeof extractClaudeUsage> | null,
 *   usage: ReturnType<typeof toPublicClaudeUsage> | null,
 *   cost: ReturnType<typeof calculateClaudeCost> | ReturnType<typeof toPublicClaudeCost> | null,
 * }}
 */
export const measureClaudeParseUsage = (
  response,
  fallbackModel,
  { roundCost = false } = {},
) => {
  if (!hasUsableClaudeUsage(response)) {
    return {
      usageInternal: null,
      usage: null,
      cost: null,
    };
  }

  const usageInternal = extractClaudeUsage(response, fallbackModel);
  const rawCost = calculateClaudeCost(usageInternal);

  return {
    usageInternal,
    usage: toPublicClaudeUsage(usageInternal),
    cost: roundCost ? toPublicClaudeCost(rawCost) : rawCost,
  };
};

/**
 * Measure usage first, then validate structured parse outcome.
 * Failed validation throws AppError with usage/cost details when available.
 *
 * @param {unknown} response
 * @param {string} fallbackModel
 * @param {{ roundCost?: boolean }} [options]
 */
export const finalizeClaudeParseResponse = (
  response,
  fallbackModel,
  options = {},
) => {
  const measured = measureClaudeParseUsage(response, fallbackModel, options);

  /** @type {Record<string, unknown> | undefined} */
  let details;
  if (measured.usage != null) {
    details = {
      usage: measured.usage,
      cost:
        measured.cost == null
          ? null
          : options.roundCost
            ? measured.cost
            : toPublicClaudeCost(measured.cost),
    };
  }

  assertClaudeStructuredParseSucceeded(
    /** @type {{ stop_reason?: string | null, parsed_output?: unknown }} */ (
      response
    ),
    details,
  );

  return measured;
};
