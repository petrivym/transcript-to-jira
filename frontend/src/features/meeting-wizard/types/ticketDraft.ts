import type {
  AnalysisValidation,
  TicketPriority,
} from '../../../shared/api';

export type { AnalysisValidation, TicketPriority };

export interface TicketDraft {
  summary: string;
  description: string;
  dueDateText: string | null;
  priority: TicketPriority | null;
  evidenceQuote: string;
}
