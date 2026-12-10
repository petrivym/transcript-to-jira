import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { anthropic } from '../config/anthropic.js';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errors.js';
import { createAppError } from '../errors/app-error.js';
import { mapAnthropicError } from '../errors/map-anthropic-error.js';
import { calculateClaudeCost } from '../helpers/calculate-claude-cost.js';
import { extractClaudeUsage } from '../helpers/extract-claude-usage.js';
import { MEETING_ANALYSIS_SYSTEM_PROMPT } from '../prompts/meeting-analysis.prompt.js';
import { AnalysisSchema } from '../schemas/analysis.schema.js';

/**
 * @param {string} transcript
 * @returns {Promise<{
 *   analysis: import('zod').infer<typeof AnalysisSchema>,
 *   usage: {
 *     model: string,
 *     inputTokens: number,
 *     uncachedInputTokens: number,
 *     outputTokens: number,
 *     cacheCreationInputTokens: number,
 *     cacheReadInputTokens: number,
 *     totalInputTokens: number,
 *     totalTokens: number,
 *   },
 *   cost: ReturnType<typeof calculateClaudeCost>,
 * }>}
 */
export const analyzeTranscriptWithClaude = async (transcript) => {
  try {
    const response = await anthropic.messages.parse({
      model: env.CLAUDE_MODEL,
      max_tokens: env.CLAUDE_MAX_TOKENS,
      system: MEETING_ANALYSIS_SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: transcript,
        },
      ],
      output_config: {
        format: zodOutputFormat(AnalysisSchema),
      },
    });

    if (response.stop_reason === 'refusal') {
      throw createAppError(ERROR_CODES.CLAUDE_REFUSAL);
    }

    if (response.stop_reason === 'max_tokens') {
      throw createAppError(ERROR_CODES.CLAUDE_MAX_TOKENS);
    }

    if (response.parsed_output == null) {
      throw createAppError(ERROR_CODES.CLAUDE_PARSE_ERROR);
    }

    const usage = extractClaudeUsage(response, env.CLAUDE_MODEL);
    const cost = calculateClaudeCost(usage);

    return {
      analysis: response.parsed_output,
      usage: {
        model: usage.model,
        inputTokens: usage.inputTokens,
        uncachedInputTokens: usage.uncachedInputTokens,
        outputTokens: usage.outputTokens,
        cacheCreationInputTokens: usage.cacheCreationInputTokens,
        cacheReadInputTokens: usage.cacheReadInputTokens,
        totalInputTokens: usage.totalInputTokens,
        totalTokens: usage.totalTokens,
      },
      cost,
    };
  } catch (error) {
    return mapAnthropicError(error);
  }
};
