import { anthropic } from "../../src/config/anthropic.js";
import { AnalysisSchema } from "../../src/schemas/analysis.schema.js";

/** @returns {import('zod').infer<typeof AnalysisSchema>} */
export const createEmptyAnalysis = () => ({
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
  actions: [
    {
      id: "action-1",
      summary: "Investigate login issue",
      description: "John will investigate the login issue by Friday.",
      ownerName: "John",
      dueDateText: "Friday",
      priority: "High",
      status: "confirmed",
      missingInformation: [],
      evidence: {
        quote: "John: I will investigate the login issue by Friday.",
      },
    },
  ],
  decisions: [
    {
      id: "decision-1",
      summary: "Use SQL Server",
      description: "Team agreed to use SQL Server.",
      context: null,
      relatedActionIds: [],
      evidence: { quote: "Alex: Agreed. SQL Server it is." },
    },
  ],
  risks: [
    {
      id: "risk-1",
      description: "Payment gateway sandbox access is missing.",
      impact: "Testing may be delayed.",
      mitigation: "Escalate to vendor support.",
      ownerName: "Sarah",
      relatedActionIds: ["action-1"],
      evidence: {
        quote:
          "Sarah: We still do not have access to the payment gateway sandbox.",
      },
    },
  ],
  openQuestions: [
    {
      id: "question-1",
      question: "Who owns the migration runbook?",
      context: null,
      relatedActionSummary: null,
      ownerName: "Mike",
      relatedActionIds: [],
      evidence: { quote: "Mike: Who owns the migration runbook?" },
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
  const parsed = AnalysisSchema.parse(analysis);

  return {
    id: "msg_test_mock",
    type: "message",
    role: "assistant",
    model: options.model ?? "claude-mock-test",
    stop_reason: options.stopReason ?? "end_turn",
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
 * Replace `anthropic.messages.parse` for the duration of a callback.
 *
 * @param {(params: unknown) => Promise<unknown> | unknown} implementation
 * @param {() => Promise<void>} run
 */
export const withMockedClaudeParse = async (implementation, run) => {
  const originalParse = anthropic.messages.parse;
  const calls = [];

  anthropic.messages.parse = async (params) => {
    calls.push(params);
    return implementation(params);
  };

  try {
    await run();
  } finally {
    anthropic.messages.parse = originalParse;
  }

  return calls;
};
