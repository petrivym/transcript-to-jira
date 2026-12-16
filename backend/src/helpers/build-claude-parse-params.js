import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

/**
 * Shared Messages API params for production transcript parse calls
 * (single user message + structured output). Optional effort/thinking for
 * main analysis (Haiku adaptive thinking). Pre-validation omits them.
 *
 * @param {{
 *   model: string,
 *   maxTokens: number,
 *   system: string,
 *   transcript: string,
 *   schema: import('zod').ZodTypeAny,
 *   effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max' | null,
 *   thinking?: { type: 'adaptive' } | null,
 * }} options
 */
export const buildClaudeTranscriptParseParams = ({
  model,
  maxTokens,
  system,
  transcript,
  schema,
  effort = null,
  thinking = null,
}) => {
  /** @type {Record<string, unknown>} */
  const outputConfig = {
    format: zodOutputFormat(schema),
  };

  if (effort != null) {
    outputConfig.effort = effort;
  }

  /** @type {Record<string, unknown>} */
  const params = {
    model,
    max_tokens: maxTokens,
    system,
    messages: [
      {
        role: 'user',
        content: transcript,
      },
    ],
    output_config: outputConfig,
  };

  if (thinking != null) {
    params.thinking = thinking;
  }

  // Haiku 5.5 does not support these sampling knobs with adaptive thinking.
  delete params.temperature;
  delete params.top_p;
  delete params.top_k;

  if (
    params.thinking &&
    typeof params.thinking === 'object' &&
    'budget_tokens' in /** @type {object} */ (params.thinking)
  ) {
    throw new Error(
      'Legacy budget_tokens thinking is not allowed for production Claude calls',
    );
  }

  return params;
};
