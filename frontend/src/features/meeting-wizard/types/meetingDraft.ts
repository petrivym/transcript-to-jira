import type {
  ActionStatus,
  AnalysisValidation,
  JiraIssueTypeName,
  MeetingAcceptanceCriterion,
  MeetingDecision,
  MeetingOpenQuestion,
  MeetingRisk,
  TicketPriority,
} from '../../../shared/api';

export type {
  ActionStatus,
  AnalysisValidation,
  JiraIssueTypeName,
  TicketPriority,
};

export type ReviewStatus = 'active' | 'rejected';

export interface ReviewableAcceptanceCriterion
  extends MeetingAcceptanceCriterion {
  reviewStatus: ReviewStatus;
}

export interface EditableActionDraft {
  id: string;
  summary: string;
  description: string;
  ownerName: string | null;
  dueDateText: string | null;
  priority: TicketPriority | null;
  status: ActionStatus;
  jiraIssueType: JiraIssueTypeName;
  missingInformation: string[];
  acceptanceCriteria: ReviewableAcceptanceCriterion[];
  evidenceQuote: string;
  reviewStatus: ReviewStatus;
}

export interface ReviewableDecision extends MeetingDecision {
  reviewStatus: ReviewStatus;
}

export interface ReviewableRisk extends MeetingRisk {
  reviewStatus: ReviewStatus;
}

export interface ReviewableOpenQuestion extends MeetingOpenQuestion {
  reviewStatus: ReviewStatus;
}

export interface MeetingAnalysisDraft {
  actions: EditableActionDraft[];
  decisions: ReviewableDecision[];
  risks: ReviewableRisk[];
  openQuestions: ReviewableOpenQuestion[];
}

/** Active-only projection for the next wizard step. */
export interface ActiveMeetingDraft {
  actions: EditableActionDraft[];
  decisions: ReviewableDecision[];
  risks: ReviewableRisk[];
  openQuestions: ReviewableOpenQuestion[];
}
