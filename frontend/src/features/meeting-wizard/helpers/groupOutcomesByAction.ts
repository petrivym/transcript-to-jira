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
  meetingLevel: RelatedOutcomesGroup;
};

const hasRelatedItems = (group: RelatedOutcomesGroup): boolean =>
  group.decisions.length > 0 ||
  group.risks.length > 0 ||
  group.openQuestions.length > 0;

/**
 * Resolve which Action IDs an outcome should appear under.
 * Uses relatedActionIds only — never relatedActionSummary or text matching.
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

/**
 * True when the outcome should appear in Meeting-level Outcomes:
 * empty relatedActionIds, or no remaining valid Action links.
 */
export const isMeetingLevelOutcome = (
  relatedActionIds: string[],
  actionIds: Set<string>,
): boolean =>
  resolveValidRelatedActionIds(relatedActionIds, actionIds).length === 0;

/**
 * Related outcomes for one Action in the Review UI.
 * Includes rejected outcomes so they stay disabled in place with Restore.
 * Does not include meeting-level outcomes.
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
      item.relatedActionIds.includes(actionId),
    ),
    risks: draft.risks.filter((item) =>
      item.relatedActionIds.includes(actionId),
    ),
    openQuestions: draft.openQuestions.filter((item) =>
      item.relatedActionIds.includes(actionId),
    ),
  };
};

/**
 * Outcomes that are not linked to any Action currently present in the draft.
 * Rejected outcomes stay under their linked actions instead of moving here.
 */
export const getMeetingLevelOutcomes = (
  draft: MeetingAnalysisDraft,
): RelatedOutcomesGroup => {
  const actionIds = new Set(draft.actions.map((action) => action.id));

  return {
    decisions: draft.decisions.filter((item) =>
      isMeetingLevelOutcome(item.relatedActionIds, actionIds),
    ),
    risks: draft.risks.filter((item) =>
      isMeetingLevelOutcome(item.relatedActionIds, actionIds),
    ),
    openQuestions: draft.openQuestions.filter((item) =>
      isMeetingLevelOutcome(item.relatedActionIds, actionIds),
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
    meetingLevel: getMeetingLevelOutcomes(draft),
  };
};

export const relatedGroupHasItems = hasRelatedItems;
