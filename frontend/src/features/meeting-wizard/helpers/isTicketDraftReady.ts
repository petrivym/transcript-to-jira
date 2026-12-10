import type {
  AnalysisValidation,
  TicketDraft,
} from '../types/ticketDraft';

export const isTicketDraftReady = (
  draft: TicketDraft | null,
  validation: AnalysisValidation | null,
): boolean => {
  if (!draft || !validation) {
    return false;
  }

  if (!validation.isValid || validation.errors.length > 0) {
    return false;
  }

  return (
    draft.summary.trim().length > 0 && draft.description.trim().length > 0
  );
};
