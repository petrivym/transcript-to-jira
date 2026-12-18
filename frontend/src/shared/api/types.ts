export type TicketPriority = 'Highest' | 'High' | 'Medium' | 'Low';

export type ActionStatus = 'confirmed' | 'candidate';

export type JiraIssueTypeName = 'Task' | 'Bug';

export interface EvidenceQuote {
  quote: string;
}

export interface MeetingAcceptanceCriterion {
  id: string;
  description: string;
  evidence: EvidenceQuote;
}

export interface AssigneeCandidate {
  accountId: string;
  displayName: string;
}

export interface AssigneeMatch {
  status: 'matched' | 'ambiguous' | 'none';
  accountId: string | null;
  candidates: AssigneeCandidate[];
  /** Owner name the backend matched against Jira users. */
  ownerName: string | null;
  /** The owner is identified by the analysis AI from the transcript and the Jira user list. */
  source?: 'ai';
}

export interface MeetingAction {
  id: string;
  assigneeMatch?: AssigneeMatch;
  summary: string;
  description: string;
  ownerName: string | null;
  dueDateText: string | null;
  priority: TicketPriority | null;
  status: ActionStatus;
  jiraIssueType: JiraIssueTypeName;
  missingInformation: string[];
  acceptanceCriteria: MeetingAcceptanceCriterion[];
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
  /** Informational subset of outputTokens; not billed separately. */
  thinkingTokens?: number;
  cacheCreationInputTokens: number;
  cacheReadInputTokens: number;
  totalInputTokens: number;
  totalTokens: number;
}

export type ClaudeCostStatus = 'complete' | 'incomplete' | 'unavailable';

export interface ClaudeCostEstimate {
  amount: number | null;
  currency: 'USD';
  isEstimated: boolean;
  /** Present on newer responses; treat missing as complete when amount is set. */
  status?: ClaudeCostStatus;
}

/** Verdict of the analysis agent on whether the input looks like a conversation. */
export type InputValidationStatus = 'valid' | 'invalid' | 'uncertain';

export interface InputValidationResult {
  status: InputValidationStatus;
  reason: string | null;
}

export type ClaudeStageStatus = 'completed' | 'failed' | 'not_started';

export interface ClaudeStageModelInfo {
  modelId: string;
  effort?: string | null;
  status: ClaudeStageStatus;
}

export interface ClaudeModelInfo {
  analysis: ClaudeStageModelInfo;
}

export interface AnalyzeTranscriptResult {
  transcript: string;
  source: 'text' | 'file';
  characterCount: number;
  analysis: MeetingAnalysis;
  validation: AnalysisValidation;
  /** `valid` or `uncertain` on success (`invalid` input is returned as an error). */
  inputValidation?: InputValidationResult;
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
  /** Actual model ID / effort used by the analysis agent. */
  modelInfo?: ClaudeModelInfo;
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
  /**
   * Optional AI usage from the analysis call (invalid input, refusal,
   * max_tokens with billable usage, etc.).
   */
  usage?: ClaudeUsageStats;
  cost?: ClaudeCostEstimate;
  /** Present with TRANSCRIPT_NOT_CONVERSATION: the agent's verdict and reason. */
  inputValidation?: InputValidationResult;
  /** Present with TRANSCRIPT_NOT_CONVERSATION: always empty arrays. */
  analysis?: MeetingAnalysis;
  modelInfo?: ClaudeModelInfo;
}
