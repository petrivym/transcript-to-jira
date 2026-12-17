import type { MeetingAnalysis } from '../../../shared/api';
import type {
  EditableActionDraft,
  MeetingAnalysisDraft,
} from '../types/meetingDraft';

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

  const actions: EditableActionDraft[] = analysis.actions.map((action) => ({
    id: action.id,
    summary: action.summary,
    description: action.description,
    ownerName: action.ownerName,
    dueDateText: action.dueDateText,
    priority: action.priority,
    status: action.status,
    jiraIssueType:
      action.jiraIssueType === 'Bug' || action.jiraIssueType === 'Task'
        ? action.jiraIssueType
        : 'Task',
    missingInformation: [...action.missingInformation],
    acceptanceCriteria: (action.acceptanceCriteria ?? []).map((criterion) => ({
      id: criterion.id,
      description: criterion.description,
      evidence: { quote: criterion.evidence.quote },
      reviewStatus: 'active' as const,
    })),
    evidenceQuote: action.evidence.quote,
    reviewStatus: 'active',
  }));

  return {
    actions,
    // Nothing is attached to an Action by default: the AI-proposed links are
    // kept as suggestions and become relatedActionIds only when the user adds them.
    decisions: analysis.decisions.map((decision) => ({
      ...decision,
      evidence: { quote: decision.evidence.quote },
      relatedActionIds: [],
      suggestedActionIds: [...decision.relatedActionIds],
      reviewStatus: 'active',
    })),
    risks: analysis.risks.map((risk) => ({
      ...risk,
      evidence: { quote: risk.evidence.quote },
      relatedActionIds: [],
      suggestedActionIds: [...risk.relatedActionIds],
      reviewStatus: 'active',
    })),
    openQuestions: analysis.openQuestions.map((question) => ({
      ...question,
      evidence: { quote: question.evidence.quote },
      relatedActionIds: [],
      suggestedActionIds: [...question.relatedActionIds],
      reviewStatus: 'active',
    })),
  };
};
