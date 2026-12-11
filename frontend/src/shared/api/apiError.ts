import type {
  ClaudeCostBreakdown,
  ClaudeCostEstimate,
  ClaudeModelInfo,
  ClaudeUsageBreakdown,
  ClaudeUsageStats,
  TranscriptPrevalidationResult,
} from './types';

export type ApiErrorAiUsage = {
  usage?: ClaudeUsageStats;
  cost?: ClaudeCostEstimate;
  usageBreakdown?: ClaudeUsageBreakdown | {
    preValidation: ClaudeUsageStats | null;
    analysis: ClaudeUsageStats | null;
  };
  costBreakdown?: ClaudeCostBreakdown | {
    preValidation: ClaudeCostEstimate | null;
    analysis: ClaudeCostEstimate | null;
  };
  preValidation?: TranscriptPrevalidationResult;
  modelInfo?: ClaudeModelInfo;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly usage?: ClaudeUsageStats;
  readonly cost?: ClaudeCostEstimate;
  readonly usageBreakdown?: ApiErrorAiUsage['usageBreakdown'];
  readonly costBreakdown?: ApiErrorAiUsage['costBreakdown'];
  readonly preValidation?: TranscriptPrevalidationResult;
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
    if (aiUsage?.usageBreakdown != null) {
      this.usageBreakdown = aiUsage.usageBreakdown;
    }
    if (aiUsage?.costBreakdown != null) {
      this.costBreakdown = aiUsage.costBreakdown;
    }
    if (aiUsage?.preValidation != null) {
      this.preValidation = aiUsage.preValidation;
    }
    if (aiUsage?.modelInfo != null) {
      this.modelInfo = aiUsage.modelInfo;
    }
  }

  get hasAiUsage(): boolean {
    return this.usage != null || this.cost != null;
  }
}
