import type {
  ActionStatus,
  AnalysisValidation,
  AssigneeCandidate,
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
  AssigneeCandidate,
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
  /** Selected Jira user (Owner). null = Unassigned. Shared by Steps 2 and 3. */
  assignee: AssigneeCandidate | null;
  /** Several Jira users matched the transcript owner: the user must confirm one. */
  assigneeCandidates: AssigneeCandidate[];
  /** Due date as `YYYY-MM-DD` (native Jira Due Date); null = none. Shared by Steps 2 and 3. */
  dueDate: string | null;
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

/**
 * `relatedActionIds` holds the Actions the user has explicitly attached the
 * item to (the only relationship source for Jira). `suggestedActionIds` keeps
 * the AI-proposed links so they can be offered as "available" Related Context.
 */
export interface ReviewableDecision extends MeetingDecision {
  reviewStatus: ReviewStatus;
  suggestedActionIds?: string[];
}

export interface ReviewableRisk extends MeetingRisk {
  reviewStatus: ReviewStatus;
  suggestedActionIds?: string[];
}

export interface ReviewableOpenQuestion extends MeetingOpenQuestion {
  reviewStatus: ReviewStatus;
  suggestedActionIds?: string[];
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
