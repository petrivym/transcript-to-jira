import type {
  EditableActionDraft,
  MeetingAnalysisDraft,
  ReviewableDecision,
  ReviewableOpenQuestion,
  ReviewableRisk,
} from '../types/meetingDraft';

export type RelatedOutcomesGroup = {
  decisions: ReviewableDecision[];
  risks: ReviewableRisk[];
  openQuestions: ReviewableOpenQuestion[];
};

export type ActionWithRelatedContext = {
  action: EditableActionDraft;
  related: RelatedOutcomesGroup;
};

export type GroupedReviewOutcomes = {
  actionsWithRelated: ActionWithRelatedContext[];
};

const hasRelatedItems = (group: RelatedOutcomesGroup): boolean =>
  group.decisions.length > 0 ||
  group.risks.length > 0 ||
  group.openQuestions.length > 0;

/**
 * Resolve which Action IDs an outcome should appear under.
 * Uses relatedActionIds only â€” never relatedActionSummary or text matching.
 * Includes rejected actions so rejected cards stay in place in the Review UI.
 */
export const resolveValidRelatedActionIds = (
  relatedActionIds: string[],
  actionIds: Set<string>,
): string[] => {
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const id of relatedActionIds) {
    if (!actionIds.has(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    valid.push(id);
  }
  return valid;
};

/** True when the outcome is attached to, or AI-suggested for, the Action. */
const isRelatedCandidate = (
  item: { relatedActionIds: string[]; suggestedActionIds?: string[] },
  actionId: string,
): boolean =>
  item.relatedActionIds.includes(actionId) ||
  (item.suggestedActionIds ?? []).includes(actionId);

/**
 * Related Context candidates for one Action in the Review UI: outcomes the
 * user has attached (`relatedActionIds`) plus outcomes the AI suggested for
 * the Action that are not attached yet. The UI tells them apart by checking
 * `relatedActionIds`.
 */
export const getRelatedOutcomesForAction = (
  draft: MeetingAnalysisDraft,
  actionId: string,
): RelatedOutcomesGroup => {
  const action = draft.actions.find((item) => item.id === actionId);
  if (!action) {
    return {
      decisions: [],
      risks: [],
      openQuestions: [],
    };
  }

  return {
    decisions: draft.decisions.filter((item) =>
      isRelatedCandidate(item, actionId),
    ),
    risks: draft.risks.filter((item) => isRelatedCandidate(item, actionId)),
    openQuestions: draft.openQuestions.filter((item) =>
      isRelatedCandidate(item, actionId),
    ),
  };
};

/**
 * Build the Review UI grouping view from canonical draft state.
 * Shared outcomes keep a single identity in draft; callers render the same
 * entity under multiple actions when relatedActionIds lists multiple IDs.
 * Rejected items remain in place (disabled) rather than a separate section.
 */
export const groupOutcomesByAction = (
  draft: MeetingAnalysisDraft,
): GroupedReviewOutcomes => {
  const actionsWithRelated: ActionWithRelatedContext[] = draft.actions.map(
    (action) => ({
      action,
      related: getRelatedOutcomesForAction(draft, action.id),
    }),
  );

  return {
    actionsWithRelated,
  };
};

export const relatedGroupHasItems = hasRelatedItems;
