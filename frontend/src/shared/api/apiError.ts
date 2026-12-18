import type {
  ClaudeCostEstimate,
  ClaudeModelInfo,
  ClaudeUsageStats,
  InputValidationResult,
} from './types';

export type ApiErrorAiUsage = {
  usage?: ClaudeUsageStats;
  cost?: ClaudeCostEstimate;
  inputValidation?: InputValidationResult;
  modelInfo?: ClaudeModelInfo;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly usage?: ClaudeUsageStats;
  readonly cost?: ClaudeCostEstimate;
  readonly inputValidation?: InputValidationResult;
  readonly modelInfo?: ClaudeModelInfo;

  constructor(
    status: number,
    code: string,
    message: string,
    aiUsage?: ApiErrorAiUsage,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    if (aiUsage?.usage != null) {
      this.usage = aiUsage.usage;
    }
    if (aiUsage?.cost != null) {
      this.cost = aiUsage.cost;
    }
    if (aiUsage?.inputValidation != null) {
      this.inputValidation = aiUsage.inputValidation;
    }
    if (aiUsage?.modelInfo != null) {
      this.modelInfo = aiUsage.modelInfo;
    }
  }

  get hasAiUsage(): boolean {
    return this.usage != null || this.cost != null;
  }
}
