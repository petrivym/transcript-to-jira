import { anthropic } from '../config/anthropic.js';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errors.js';
import { createAppError } from '../errors/app-error.js';
import { mapAnthropicError } from '../errors/map-anthropic-error.js';
import { assertRequestFitsContext } from '../helpers/claude-context-budget.js';
import { buildClaudeTranscriptParseParams } from '../helpers/build-claude-parse-params.js';
import { finalizeClaudeParseResponse } from '../helpers/claude-parse-response.js';
import { buildMeetingAnalysisSystemPrompt } from '../prompts/meeting-analysis.prompt.js';
import { AnalysisSchema } from '../schemas/analysis.schema.js';

/**
 * Explicit request timeout disables the SDK's non-streaming guard that rejects
 * large max_tokens (e.g. 32768) as "may take longer than 10 minutes".
 * @see https://platform.claude.com/docs/en/api/sdks/typescript#long-requests
 */
export const CLAUDE_ANALYSIS_REQUEST_TIMEOUT_MS = 20 * 60 * 1000;

/**
 * @param {string} transcript
 * @param {{ jiraRoster?: Array<{ ref: string, displayName: string }> }} [options]
 * @returns {Promise<{
 *   analysis: import('zod').infer<typeof AnalysisSchema>,
 *   usage: NonNullable<ReturnType<typeof finalizeClaudeParseResponse>['usage']>,
 *   cost: NonNullable<ReturnType<typeof finalizeClaudeParseResponse>['cost']>,
 *   modelId: string,
 *   effort: string,
 * }>}
 */
export const analyzeTranscriptWithClaude = async (
  transcript,
  { jiraRoster = [] } = {},
) => {
  const modelId = env.CLAUDE_MODEL;
  const effort = env.CLAUDE_ANALYSIS_EFFORT;

  try {
    const params = buildClaudeTranscriptParseParams({
      model: modelId,
      maxTokens: env.CLAUDE_MAX_TOKENS,
      system: buildMeetingAnalysisSystemPrompt(jiraRoster),
      transcript,
      schema: AnalysisSchema,
      effort,
      thinking: { type: 'adaptive' },
    });

    await assertRequestFitsContext(params);

    const response = await anthropic.messages.parse(params, {
      timeout: CLAUDE_ANALYSIS_REQUEST_TIMEOUT_MS,
    });

    const { usage, cost } = finalizeClaudeParseResponse(response, modelId);

    if (usage == null || cost == null) {
      throw createAppError(ERROR_CODES.CLAUDE_ANALYSIS_ERROR);
    }

    return {
      analysis: response.parsed_output,
      usage,
      cost,
      modelId,
      effort,
    };
  } catch (error) {
    return mapAnthropicError(error);
  }
};
