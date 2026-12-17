import type {
  ActiveMeetingDraft,
  MeetingAnalysisDraft,
  ReviewableDecision,
  ReviewableOpenQuestion,
  ReviewableRisk,
} from '../types/meetingDraft';

const filterRelatedActionIds = (
  relatedActionIds: string[],
  activeActionIds: Set<string>,
): string[] => relatedActionIds.filter((id) => activeActionIds.has(id));

/**
 * Derive active-only items for the next wizard step.
 * Original draft (including rejected items and full relatedActionIds) is unchanged.
 */
export const getActiveMeetingDraft = (
  draft: MeetingAnalysisDraft,
): ActiveMeetingDraft => {
  const activeActions = draft.actions.filter(
    (action) => action.reviewStatus === 'active',
  );
  const activeActionIds = new Set(activeActions.map((action) => action.id));

  const mapDecision = (decision: ReviewableDecision): ReviewableDecision => ({
    ...decision,
    relatedActionIds: filterRelatedActionIds(
      decision.relatedActionIds,
      activeActionIds,
    ),
  });

  const mapRisk = (risk: ReviewableRisk): ReviewableRisk => ({
    ...risk,
    relatedActionIds: filterRelatedActionIds(
      risk.relatedActionIds,
      activeActionIds,
    ),
  });

  const mapQuestion = (
    question: ReviewableOpenQuestion,
  ): ReviewableOpenQuestion => ({
    ...question,
    relatedActionIds: filterRelatedActionIds(
      question.relatedActionIds,
      activeActionIds,
    ),
  });

  return {
    actions: activeActions.map((action) => ({
      ...action,
      acceptanceCriteria: action.acceptanceCriteria.filter(
        (criterion) => criterion.reviewStatus === 'active',
      ),
    })),
    decisions: draft.decisions
      .filter((decision) => decision.reviewStatus === 'active')
      .map(mapDecision),
    risks: draft.risks
      .filter((risk) => risk.reviewStatus === 'active')
      .map(mapRisk),
    openQuestions: draft.openQuestions
      .filter((question) => question.reviewStatus === 'active')
      .map(mapQuestion),
  };
};
