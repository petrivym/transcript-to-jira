import type { TicketAnalysis } from '../../../shared/api';
import type { TicketDraft } from '../types/ticketDraft';

export const createEmptyTicketDraft = (): TicketDraft => ({
  summary: '',
  description: '',
  dueDateText: null,
  priority: null,
  evidenceQuote: '',
});

export const createTicketDraftFromAnalysis = (
  analysis: TicketAnalysis | null,
): TicketDraft => {
  if (!analysis) {
    return createEmptyTicketDraft();
  }

  return {
    summary: analysis.summary,
    description: analysis.description,
    dueDateText: analysis.dueDateText,
    priority: analysis.priority,
    evidenceQuote: analysis.evidence.quote,
  };
};
