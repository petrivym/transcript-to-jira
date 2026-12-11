import type {
  ActionStatus,
  AnalysisValidation,
  MeetingDecision,
  MeetingOpenQuestion,
  MeetingRisk,
  TicketPriority,
} from '../../../shared/api';

export type { ActionStatus, AnalysisValidation, TicketPriority };

export interface EditableActionDraft {
  id: string;
  summary: string;
  description: string;
  ownerName: string | null;
  dueDateText: string | null;
  priority: TicketPriority | null;
  status: ActionStatus;
  missingInformation: string[];
  evidenceQuote: string;
}

export interface MeetingAnalysisDraft {
  actions: EditableActionDraft[];
  decisions: MeetingDecision[];
  risks: MeetingRisk[];
  openQuestions: MeetingOpenQuestion[];
}
