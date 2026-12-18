import type { AssigneeMatch, MeetingAnalysis } from '../../../shared/api';
import type {
  EditableActionDraft,
  MeetingAnalysisDraft,
} from '../types/meetingDraft';
import { parseDueDateText } from './parseDueDateText';

/**
 * One match preselects the user, several keep the candidates for manual
 * confirmation, none leaves the Action Unassigned (a valid state).
 */
const resolveInitialAssignee = (
  match: AssigneeMatch | undefined,
): Pick<EditableActionDraft, 'assignee' | 'assigneeCandidates'> => {
  if (match?.status === 'matched' && match.accountId) {
    const user = match.candidates.find(
      (candidate) => candidate.accountId === match.accountId,
    );
    if (user) {
      return { assignee: user, assigneeCandidates: [] };
    }
  }
  if (match?.status === 'ambiguous' && match.candidates.length > 1) {
    return { assignee: null, assigneeCandidates: [...match.candidates] };
  }
  return { assignee: null, assigneeCandidates: [] };
};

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
    ...resolveInitialAssignee(action.assigneeMatch),
    summary: action.summary,
    description: action.description,
    ownerName: action.ownerName,
    dueDateText: action.dueDateText,
    dueDate: parseDueDateText(action.dueDateText),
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
    // Every AI-proposed link is attached by default. The user can remove an item;
    // it then stays listed as a suggestion (suggestedActionIds) and can be re-added.
    decisions: analysis.decisions.map((decision) => ({
      ...decision,
      evidence: { quote: decision.evidence.quote },
      relatedActionIds: [...decision.relatedActionIds],
      suggestedActionIds: [...decision.relatedActionIds],
      reviewStatus: 'active',
    })),
    risks: analysis.risks.map((risk) => ({
      ...risk,
      evidence: { quote: risk.evidence.quote },
      relatedActionIds: [...risk.relatedActionIds],
      suggestedActionIds: [...risk.relatedActionIds],
      reviewStatus: 'active',
    })),
    openQuestions: analysis.openQuestions.map((question) => ({
      ...question,
      evidence: { quote: question.evidence.quote },
      relatedActionIds: [...question.relatedActionIds],
      suggestedActionIds: [...question.relatedActionIds],
      reviewStatus: 'active',
    })),
  };
};
