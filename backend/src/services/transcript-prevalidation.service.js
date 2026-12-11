import { anthropic } from '../config/anthropic.js';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errors.js';
import { createAppError } from '../errors/app-error.js';
import { mapAnthropicError } from '../errors/map-anthropic-error.js';
import { buildClaudeTranscriptParseParams } from '../helpers/build-claude-parse-params.js';
import { finalizeClaudeParseResponse } from '../helpers/claude-parse-response.js';
import { TRANSCRIPT_PREVALIDATION_SYSTEM_PROMPT } from '../prompts/transcript-prevalidation.prompt.js';
import { TranscriptPrevalidationSchema } from '../schemas/transcript-prevalidation.schema.js';

/**
 * Lightweight Haiku gate: is this text a plausible conversation/transcript?
 *
 * @param {string} transcript
 * @returns {Promise<{
 *   status: 'valid' | 'invalid' | 'uncertain',
 *   reason: string | null,
 *   usage: NonNullable<ReturnType<typeof finalizeClaudeParseResponse>['usage']>,
 *   cost: NonNullable<ReturnType<typeof finalizeClaudeParseResponse>['cost']>,
 *   modelId: string,
 * }>}
 */
export const prevalidateTranscriptWithClaude = async (transcript) => {
  const modelId = env.CLAUDE_PREVALIDATION_MODEL;

  try {
    const response = await anthropic.messages.parse(
      buildClaudeTranscriptParseParams({
        model: modelId,
        maxTokens: env.CLAUDE_PREVALIDATION_MAX_TOKENS,
        system: TRANSCRIPT_PREVALIDATION_SYSTEM_PROMPT,
        transcript,
        schema: TranscriptPrevalidationSchema,
      }),
    );

    const { usage, cost } = finalizeClaudeParseResponse(response, modelId);

    if (usage == null || cost == null) {
      throw createAppError(ERROR_CODES.CLAUDE_ANALYSIS_ERROR);
    }

    return {
      status: response.parsed_output.status,
      reason: response.parsed_output.reason,
      usage,
      cost,
      modelId,
    };
  } catch (error) {
    return mapAnthropicError(error);
  }
};
