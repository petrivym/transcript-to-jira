export type TicketPriority = 'Highest' | 'High' | 'Medium' | 'Low';

export type ActionStatus = 'confirmed' | 'candidate';

export interface EvidenceQuote {
  quote: string;
}

export interface MeetingAction {
  id: string;
  summary: string;
  description: string;
  ownerName: string | null;
  dueDateText: string | null;
  priority: TicketPriority | null;
  status: ActionStatus;
  missingInformation: string[];
  evidence: EvidenceQuote;
}

export interface MeetingDecision {
  id: string;
  summary: string;
  description: string;
  context: string | null;
  relatedActionIds: string[];
  evidence: EvidenceQuote;
}

export interface MeetingRisk {
  id: string;
  description: string;
  impact: string | null;
  mitigation: string | null;
  ownerName: string | null;
  relatedActionIds: string[];
  evidence: EvidenceQuote;
}

export interface MeetingOpenQuestion {
  id: string;
  question: string;
  context: string | null;
  relatedActionSummary: string | null;
  ownerName: string | null;
  relatedActionIds: string[];
  evidence: EvidenceQuote;
}

export interface MeetingAnalysis {
  actions: MeetingAction[];
  decisions: MeetingDecision[];
  risks: MeetingRisk[];
  openQuestions: MeetingOpenQuestion[];
}

/** @deprecated Use MeetingAnalysis. Kept temporarily for migration clarity. */
export type TicketAnalysis = MeetingAnalysis;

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
  analysis: MeetingAnalysis;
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
