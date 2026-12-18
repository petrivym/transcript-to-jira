import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { anthropic } from '../../src/config/anthropic.js';
import { mapAnthropicError } from '../../src/errors/map-anthropic-error.js';
import { finalizeClaudeParseResponse } from '../../src/helpers/claude-parse-response.js';
import { MEETING_ANALYSIS_SYSTEM_PROMPT } from '../../src/prompts/meeting-analysis.prompt.js';
import { AnalysisSchema } from '../../src/schemas/analysis.schema.js';
import { buildAnalyzeRequestParams } from './experiment-variants.js';

/**
 * Experiment-only analyzer call. Isolated from production default model wiring.
 * Calls the analysis agent directly, without the HTTP/service layer.
 *
 * @param {string} transcript
 * @param {{
 *   model: string,
 *   maxTokens: number,
 *   effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max' | null,
 *   thinking?: { type: 'adaptive' } | null,
 *   omitSamplingParams?: boolean,
 * }} variant
 */
export const analyzeTranscriptForExperiment = async (transcript, variant) => {
  const startedMs = Date.now();

  try {
    const params = buildAnalyzeRequestParams({
      model: variant.model,
      maxTokens: variant.maxTokens,
      system: MEETING_ANALYSIS_SYSTEM_PROMPT,
      transcript,
      format: zodOutputFormat(AnalysisSchema),
      effort: variant.effort,
      thinking: variant.thinking,
      omitSamplingParams: variant.omitSamplingParams,
    });

    const response = await anthropic.messages.parse(
      /** @type {any} */ (params),
    );

    const latencyMs = Date.now() - startedMs;
    const contentBlockTypes = Array.isArray(response.content)
      ? response.content.map((block) => block?.type ?? 'unknown')
      : [];

    const { usage, usageInternal, cost } = finalizeClaudeParseResponse(
      response,
      variant.model,
      { roundCost: true },
    );
    const thinkingTokens =
      usageInternal != null && usageInternal.thinkingTokens > 0
        ? usageInternal.thinkingTokens
        : null;

    return {
      analysis: response.parsed_output,
      usage,
      cost,
      latencyMs,
      stopReason: response.stop_reason ?? null,
      contentBlockTypes,
      thinkingTokens,
      requestParams: {
        model: params.model,
        max_tokens: params.max_tokens,
        effort: params.output_config?.effort ?? null,
        thinking: params.thinking ?? null,
        hasFormat: Boolean(params.output_config?.format),
        hasTemperature: Object.prototype.hasOwnProperty.call(
          params,
          'temperature',
        ),
        hasTopP: Object.prototype.hasOwnProperty.call(params, 'top_p'),
        hasTopK: Object.prototype.hasOwnProperty.call(params, 'top_k'),
        hasBudgetTokens: Boolean(
          params.thinking &&
            typeof params.thinking === 'object' &&
            'budget_tokens' in /** @type {object} */ (params.thinking),
        ),
      },
    };
  } catch (error) {
    const latencyMs = Date.now() - startedMs;
    if (error && typeof error === 'object') {
      /** @type {any} */ (error).latencyMs = latencyMs;
    }
    return mapAnthropicError(error);
  }
};
