export type TicketPriority = 'Highest' | 'High' | 'Medium' | 'Low';

export interface TicketAnalysis {
  summary: string;
  description: string;
  dueDateText: string | null;
  priority: TicketPriority | null;
  evidence: {
    quote: string;
  };
}

export interface AnalysisValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ClaudeUsageStats {
  model: string;
  inputTokens: number;
  uncachedInputTokens: number;
  outputTokens: number;
  cacheCreationInputTokens: number;
  cacheReadInputTokens: number;
  totalInputTokens: number;
  totalTokens: number;
}

export interface ClaudeCostEstimate {
  amount: number | null;
  currency: 'USD';
  isEstimated: boolean;
}

export interface AnalyzeTranscriptResult {
  transcript: string;
  source: 'text' | 'file';
  characterCount: number;
  analysis: TicketAnalysis | null;
  validation: AnalysisValidation;
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
}

export interface AnalyzeSuccessResponse {
  success: true;
  data: AnalyzeTranscriptResult;
}

export interface AnalyzeErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}
