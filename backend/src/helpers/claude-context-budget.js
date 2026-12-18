import { anthropic } from '../config/anthropic.js';
import { getClaudeModelLimits } from '../config/claude-model-limits.js';
import { ERROR_CODES } from '../constants/errors.js';
import { createAppError } from '../errors/app-error.js';

const formatCount = (value) => value.toLocaleString('en-US');

/**
 * Count the complete assembled request (system prompt, output schema, thinking
 * config and transcript) with Anthropic's Token Counting API and make sure the
 * input plus the reserved output budget fits the model's context window.
 *
 * `max_tokens` also covers adaptive thinking, so reserving it leaves room for
 * both the answer and the thinking. Nothing is truncated: when the request
 * genuinely does not fit, the actual counts are reported.
 *
 * A failing count call never blocks the analysis (the real request is the
 * final judge); the failure is logged instead.
 *
 * @param {Record<string, unknown> & { model: string, max_tokens: number }} params
 *   Messages API params exactly as they will be sent to `messages.parse`.
 * @returns {Promise<{ inputTokens: number, maxOutputTokens: number, contextWindow: number | null } | null>}
 */
export const assertRequestFitsContext = async (params) => {
  const { max_tokens: maxOutputTokens, ...countParams } = params;
  const modelId = params.model;
  const limits = getClaudeModelLimits(modelId);

  let inputTokens;
  try {
    const counted = await anthropic.messages.countTokens(countParams);
    inputTokens = counted.input_tokens;
  } catch (error) {
    console.warn(
      `[claude-context] Token counting failed for ${modelId}; continuing without a pre-check (${error?.name ?? 'error'}).`,
    );
    return null;
  }

  const contextWindow = limits?.contextWindow ?? null;
  console.info(
    `[claude-context] ${JSON.stringify({
      model: modelId,
      inputTokens,
      maxOutputTokens,
      contextWindow,
      remainingAfterReserve:
        contextWindow == null ? null : contextWindow - inputTokens - maxOutputTokens,
    })}`,
  );

  if (contextWindow != null && inputTokens + maxOutputTokens > contextWindow) {
    const available = contextWindow - maxOutputTokens;
    throw createAppError(
      ERROR_CODES.CLAUDE_CONTEXT_LENGTH,
      `Transcript exceeds the model context window: the request needs ${formatCount(inputTokens)} input tokens (system prompt, schema and transcript), but only ${formatCount(available)} are available on ${modelId} (${formatCount(contextWindow)}-token context minus ${formatCount(maxOutputTokens)} reserved for output and thinking).`,
      undefined,
      {},
    );
  }

  return { inputTokens, maxOutputTokens, contextWindow };
};