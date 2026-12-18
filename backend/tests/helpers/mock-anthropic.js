import { anthropic } from '../../src/config/anthropic.js';
import { env } from '../../src/config/env.js';
import { AnalysisSchema } from '../../src/schemas/analysis.schema.js';

export const VALID_INPUT = Object.freeze({ status: 'valid', reason: null });

/** @returns {import('zod').infer<typeof AnalysisSchema>} */
export const createEmptyAnalysis = () => ({
  inputValidation: { ...VALID_INPUT },
  actions: [],
  decisions: [],
  risks: [],
  openQuestions: [],
});

/**
 * Minimal valid analysis covering new Risk / Open Question fields.
 *
 * @returns {import('zod').infer<typeof AnalysisSchema>}
 */
export const createRichAnalysis = () => ({
  inputValidation: { ...VALID_INPUT },
  actions: [
    {
      id: 'action-1',
      summary: 'Investigate login issue',
      description: 'John will investigate the login issue by Friday.',
      ownerName: 'John',
      ownerJiraRefs: [],
      dueDateText: 'Friday',
      priority: 'High',
      status: 'confirmed',
      jiraIssueType: 'Task',
      missingInformation: [],
      acceptanceCriteria: [
        {
          id: 'criterion-1',
          description: 'Login works on staging with the new auth flow.',
          evidence: {
            quote: 'John: I will investigate the login issue by Friday.',
          },
        },
      ],
      evidence: {
        quote: 'John: I will investigate the login issue by Friday.',
      },
    },
  ],
  decisions: [
    {
      id: 'decision-1',
      summary: 'Use SQL Server',
      description: 'Team agreed to use SQL Server.',
      context: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'Alex: Agreed. SQL Server it is.' },
    },
  ],
  risks: [
    {
      id: 'risk-1',
      description: 'Payment gateway sandbox access is missing.',
      impact: 'Testing may be delayed.',
      mitigation: 'Escalate to vendor support.',
      ownerName: 'Sarah',
      relatedActionIds: ['action-1'],
      evidence: {
        quote:
          'Sarah: We still do not have access to the payment gateway sandbox.',
      },
    },
  ],
  openQuestions: [
    {
      id: 'question-1',
      question: 'Who owns the migration runbook?',
      context: null,
      relatedActionSummary: null,
      ownerName: 'Mike',
      relatedActionIds: ['action-1'],
      evidence: { quote: 'Mike: Who owns the migration runbook?' },
    },
  ],
});

/**
 * @param {import('zod').infer<typeof AnalysisSchema>} analysis
 * @param {{
 *   stopReason?: string | null,
 *   model?: string,
 *   usage?: Record<string, number | null | undefined>,
 * }} [options]
 */
export const createParseResponse = (analysis, options = {}) => {
  // Older inline fixtures predate inputValidation / per-action defaults.
  const parsed = AnalysisSchema.parse({
    inputValidation: { ...VALID_INPUT },
    ...analysis,
    actions: (analysis.actions ?? []).map((action) => ({
      ownerJiraRefs: [],
      jiraIssueType: 'Task',
      ...action,
    })),
  });

  return {
    id: 'msg_test_mock',
    type: 'message',
    role: 'assistant',
    model: options.model ?? 'claude-mock-test',
    stop_reason: options.stopReason ?? 'end_turn',
    stop_sequence: null,
    content: [],
    parsed_output: parsed,
    usage: {
      input_tokens: options.usage?.input_tokens ?? 120,
      output_tokens: options.usage?.output_tokens ?? 80,
      cache_creation_input_tokens:
        options.usage?.cache_creation_input_tokens ?? 0,
      cache_read_input_tokens: options.usage?.cache_read_input_tokens ?? 0,
    },
  };
};

/**
 * Replace `anthropic.messages.parse` (and stub `countTokens`) for the duration of a callback.
 *
 * @param {(params: unknown) => Promise<unknown> | unknown} implementation
 * @param {() => Promise<void>} run
 */
export const withMockedClaudeParse = async (implementation, run) => {
  const originalParse = anthropic.messages.parse;
  const originalCountTokens = anthropic.messages.countTokens;
  const calls = [];

  // The token pre-check must never reach the network in tests.
  anthropic.messages.countTokens = async () => ({ input_tokens: 1_000 });

  anthropic.messages.parse = async (params) => {
    calls.push(params);
    return implementation(params);
  };

  try {
    await run();
  } finally {
    anthropic.messages.parse = originalParse;
    anthropic.messages.countTokens = originalCountTokens;
  }

  return calls;
};

/**
 * Mock the single analysis call. `inputValidation` overrides the verdict
 * embedded in `analysis`, so tests can focus on valid / invalid / uncertain.
 *
 * @param {{
 *   inputValidation?: { status: 'valid' | 'invalid' | 'uncertain', reason: string | null },
 *   analysis?: import('zod').infer<typeof AnalysisSchema> | Error | ((params: unknown) => unknown),
 *   analysisUsage?: Record<string, number>,
 *   analysisModel?: string,
 * }} options
 * @param {() => Promise<void>} run
 */
export const withAnalyzeMocks = async (options, run) => {
  const {
    inputValidation,
    analysis = createEmptyAnalysis(),
    analysisUsage,
    analysisModel = env.CLAUDE_MODEL,
  } = options;

  return withMockedClaudeParse(async (params) => {
    if (analysis instanceof Error) {
      throw analysis;
    }
    if (typeof analysis === 'function') {
      return analysis(params);
    }
    return createParseResponse(
      inputValidation ? { ...analysis, inputValidation } : analysis,
      { model: analysisModel, usage: analysisUsage },
    );
  }, run);
};