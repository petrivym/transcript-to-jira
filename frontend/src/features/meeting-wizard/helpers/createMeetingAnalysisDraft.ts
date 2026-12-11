import type { MeetingAnalysis } from '../../../shared/api';
import type {
  EditableActionDraft,
  MeetingAnalysisDraft,
} from '../types/meetingDraft';

const createActionId = (index: number): string => `action-${index}`;

export const createEmptyMeetingAnalysisDraft = (): MeetingAnalysisDraft => ({
  actions: [],
  decisions: [],
  risks: [],
  openQuestions: [],
});

export const createMeetingAnalysisDraft = (
  analysis: MeetingAnalysis | null | undefined,
): MeetingAnalysisDraft => {
  if (!analysis) {
    return createEmptyMeetingAnalysisDraft();
  }

  const actions: EditableActionDraft[] = analysis.actions.map(
    (action, index) => ({
      id: createActionId(index),
      summary: action.summary,
      description: action.description,
      ownerName: action.ownerName,
      dueDateText: action.dueDateText,
      priority: action.priority,
      status: action.status,
      missingInformation: [...action.missingInformation],
      evidenceQuote: action.evidence.quote,
    }),
  );

  return {
    actions,
    decisions: analysis.decisions.map((decision) => ({
      ...decision,
      evidence: { quote: decision.evidence.quote },
    })),
    risks: analysis.risks.map((risk) => ({
      ...risk,
      evidence: { quote: risk.evidence.quote },
    })),
    openQuestions: analysis.openQuestions.map((question) => ({
      ...question,
      evidence: { quote: question.evidence.quote },
    })),
  };
};
