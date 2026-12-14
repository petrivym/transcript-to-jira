import type {
  AnalysisValidation,
  MeetingAnalysisDraft,
} from '../types/meetingDraft';

export const getActionFieldErrors = (
  draft: MeetingAnalysisDraft,
): Record<string, { summary?: string; description?: string }> => {
  const errors: Record<string, { summary?: string; description?: string }> =
    {};

  for (const action of draft.actions) {
    if (action.reviewStatus === 'rejected') {
      continue;
    }

    const summaryError =
      action.summary.trim().length === 0 ? 'Summary is required.' : undefined;
    const descriptionError =
      action.description.trim().length === 0
        ? 'Description is required.'
        : undefined;

    if (summaryError || descriptionError) {
      errors[action.id] = {
        summary: summaryError,
        description: descriptionError,
      };
    }
  }

  return errors;
};

export const isMeetingDraftReady = (
  draft: MeetingAnalysisDraft | null,
  validation: AnalysisValidation | null,
): boolean => {
  if (!draft || !validation) {
    return false;
  }

  if (!validation.isValid || validation.errors.length > 0) {
    return false;
  }

  const fieldErrors = getActionFieldErrors(draft);
  return Object.keys(fieldErrors).length === 0;
};
