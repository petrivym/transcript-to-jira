import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Heading,
  Typography,
} from '@eleks-ui/components';
import type {
  ClaudeCostEstimate,
  ClaudeModelInfo,
  ClaudeUsageStats,
} from '../../../../shared/api';
import {
  groupOutcomesByAction,
  type ActionWithRelatedContext,
} from '../../helpers/groupOutcomesByAction';
import { getActionFieldErrors } from '../../helpers/isMeetingDraftReady';
import {
  parseValidationWarning,
  type ActionHighlightTarget,
} from '../../helpers/parseValidationWarning';
import { useJiraUsers } from '../../hooks/useJiraUsers';
import type {
  AnalysisValidation,
  EditableActionDraft,
  MeetingAnalysisDraft,
  ReviewableDecision,
  ReviewableOpenQuestion,
  ReviewableRisk,
  ReviewStatus,
} from '../../types/meetingDraft';
import { AnalysisModelInfo } from '../AnalysisModelInfo/AnalysisModelInfo';
import { AnalysisUsageStats } from '../AnalysisUsageStats/AnalysisUsageStats';
import { ActionItemCard } from './ActionItemCard';
import { CategorySection } from './CategorySection';
import {
  RelatedContextPanel,
  type RelatedContextCategory,
} from './RelatedContextPanel';

interface ReviewMeetingStepProps {
  draft: MeetingAnalysisDraft;
  validation: AnalysisValidation;
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
  modelInfo?: ClaudeModelInfo;
  onChange: (draft: MeetingAnalysisDraft) => void;
}

type ReviewSectionId = 'review-section-actions';

type RejectableCategory = 'actions' | 'decisions' | 'risks' | 'openQuestions';

const chipSx = { cursor: 'pointer' } as const;

const updateActionLinks = <T extends { relatedActionIds: string[] }>(
  items: T[],
  matches: (item: T) => boolean,
  actionId: string,
  attached: boolean,
): T[] =>
  items.map((item) => {
    if (!matches(item)) {
      return item;
    }
    const alreadyAttached = item.relatedActionIds.includes(actionId);
    if (attached === alreadyAttached) {
      return item;
    }
    return {
      ...item,
      relatedActionIds: attached
        ? [...item.relatedActionIds, actionId]
        : item.relatedActionIds.filter((id) => id !== actionId),
    };
  });

export const ReviewMeetingStep = ({
  draft,
  validation,
  usage,
  cost,
  modelInfo,
  onChange,
}: ReviewMeetingStepProps) => {
  const jiraUsers = useJiraUsers();
  // Fields a validation warning flags stay lit yellow (not an error) until the
  // user touches them or the warnings change; clicking a warning lights its
  // field again and scrolls to it.
  // Dismissals belong to one set of warnings: new warnings start lit again.
  const flaggedMessages = [
    ...validation.errors,
    ...(validation.warnings ?? []),
  ];
  const warningsKey = flaggedMessages.join('\n');
  const [dismissal, setDismissal] = useState<{ key: string; ids: string[] }>({
    key: warningsKey,
    ids: [],
  });
  const dismissedWarnings = useMemo(
    () => new Set(dismissal.key === warningsKey ? dismissal.ids : []),
    [dismissal, warningsKey],
  );
  const updateDismissed = (update: (ids: Set<string>) => Set<string>) =>
    setDismissal({
      key: warningsKey,
      ids: [...update(dismissedWarnings)],
    });
  /** Where a warning points; criteria dropped entirely leave no card, so the Action is flagged. */
  const resolveWarningTarget = (message: string) => {
    const parsed = parseValidationWarning(message);
    const action = parsed
      ? draft.actions.find((item) => item.id === parsed.actionId)
      : undefined;
    if (!parsed || !action) {
      return null;
    }
    const target: ActionHighlightTarget =
      parsed.target === 'acceptanceCriteria' &&
      action.acceptanceCriteria.length === 0
        ? 'card'
        : parsed.target;
    return { action, target };
  };

  const warningTargetsByAction = useMemo(() => {
    const byAction = new Map<string, Set<ActionHighlightTarget>>();
    flaggedMessages.forEach((message) => {
      const resolved = resolveWarningTarget(message);
      if (!resolved) {
        return;
      }
      const key = `${resolved.action.id}:${resolved.target}`;
      if (dismissedWarnings.has(key)) {
        return;
      }
      const targets = byAction.get(resolved.action.id) ?? new Set();
      targets.add(resolved.target);
      byAction.set(resolved.action.id, targets);
    });
    return byAction;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warningsKey, draft.actions, dismissedWarnings]);

  const dismissWarning = (actionId: string, target: ActionHighlightTarget) => {
    updateDismissed((current) => new Set(current).add(`${actionId}:${target}`));
  };

  /** Scroll to the Action field a validation warning is about and light it again. */
  const handleWarningClick = (message: string) => {
    const resolved = resolveWarningTarget(message);
    if (!resolved) {
      return;
    }
    const { action, target } = resolved;

    updateDismissed((current) => {
      const next = new Set(current);
      next.delete(`${action.id}:${target}`);
      return next;
    });

    const targetId =
      target === 'card'
        ? `action-card-${action.id}`
        : target === 'acceptanceCriteria'
          ? `action-${action.id}-acceptance-criteria`
          : `action-${action.id}-${target}`;

    // No focus here: touching a field is what clears its highlight.
    window.setTimeout(() => {
      document
        .getElementById(targetId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
  };
  const fieldErrors = getActionFieldErrors(draft);
  const grouped = useMemo(() => groupOutcomesByAction(draft), [draft]);

  const navigateToSection = (sectionId: ReviewSectionId) => {
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 0);
  };

  const updateAction = (updated: EditableActionDraft) => {
    onChange({
      ...draft,
      actions: draft.actions.map((action) =>
        action.id === updated.id ? updated : action,
      ),
    });
  };

  const updateDecision = (updated: ReviewableDecision) => {
    onChange({
      ...draft,
      decisions: draft.decisions.map((decision) =>
        decision.id === updated.id ? updated : decision,
      ),
    });
  };

  const updateRisk = (updated: ReviewableRisk) => {
    onChange({
      ...draft,
      risks: draft.risks.map((risk) =>
        risk.id === updated.id ? updated : risk,
      ),
    });
  };

  const updateQuestion = (updated: ReviewableOpenQuestion) => {
    onChange({
      ...draft,
      openQuestions: draft.openQuestions.map((question) =>
        question.id === updated.id ? updated : question,
      ),
    });
  };

  /** Attach an outcome to (or detach it from) an Action via relatedActionIds. */
  const setRelatedContextLink = (
    category: RelatedContextCategory,
    id: string,
    actionId: string,
    attached: boolean,
  ) => {
    const matchesId = (item: { id: string }) => item.id === id;
    onChange({
      ...draft,
      decisions:
        category === 'decisions'
          ? updateActionLinks(draft.decisions, matchesId, actionId, attached)
          : draft.decisions,
      risks:
        category === 'risks'
          ? updateActionLinks(draft.risks, matchesId, actionId, attached)
          : draft.risks,
      openQuestions:
        category === 'openQuestions'
          ? updateActionLinks(
              draft.openQuestions,
              matchesId,
              actionId,
              attached,
            )
          : draft.openQuestions,
    });
  };

  /** Attach every AI-suggested, still-active outcome of the Action. */
  const addAllRelatedContext = (actionId: string) => {
    const isSuggestedActive = (item: {
      reviewStatus: ReviewStatus;
      suggestedActionIds?: string[];
    }) =>
      item.reviewStatus === 'active' &&
      (item.suggestedActionIds ?? []).includes(actionId);

    onChange({
      ...draft,
      decisions: updateActionLinks(
        draft.decisions,
        isSuggestedActive,
        actionId,
        true,
      ),
      risks: updateActionLinks(draft.risks, isSuggestedActive, actionId, true),
      openQuestions: updateActionLinks(
        draft.openQuestions,
        isSuggestedActive,
        actionId,
        true,
      ),
    });
  };

  /** Detach every outcome currently attached to the Action. */
  const removeAllRelatedContext = (actionId: string) => {
    const isAttached = (item: { relatedActionIds: string[] }) =>
      item.relatedActionIds.includes(actionId);

    onChange({
      ...draft,
      decisions: updateActionLinks(
        draft.decisions,
        isAttached,
        actionId,
        false,
      ),
      risks: updateActionLinks(draft.risks, isAttached, actionId, false),
      openQuestions: updateActionLinks(
        draft.openQuestions,
        isAttached,
        actionId,
        false,
      ),
    });
  };

  const setItemReviewStatus = (
    category: RejectableCategory,
    id: string,
    reviewStatus: ReviewStatus,
  ) => {
    if (category === 'actions') {
      onChange({
        ...draft,
        actions: draft.actions.map((action) =>
          action.id === id ? { ...action, reviewStatus } : action,
        ),
      });
      return;
    }
    if (category === 'decisions') {
      onChange({
        ...draft,
        decisions: draft.decisions.map((decision) =>
          decision.id === id ? { ...decision, reviewStatus } : decision,
        ),
      });
      return;
    }
    if (category === 'risks') {
      onChange({
        ...draft,
        risks: draft.risks.map((risk) =>
          risk.id === id ? { ...risk, reviewStatus } : risk,
        ),
      });
      return;
    }
    onChange({
      ...draft,
      openQuestions: draft.openQuestions.map((question) =>
        question.id === id ? { ...question, reviewStatus } : question,
      ),
    });
  };

  const renderActionCard = (
    { action, related }: ActionWithRelatedContext,
    index: number,
  ) => (
    <ActionItemCard
      key={action.id}
      action={action}
      number={index + 1}
      jiraUsers={jiraUsers.users}
      jiraUsersLoading={jiraUsers.isLoading}
      jiraUsersError={jiraUsers.error}
      summaryError={fieldErrors[action.id]?.summary}
      descriptionError={fieldErrors[action.id]?.description}
      warningTargets={warningTargetsByAction.get(action.id)}
      onWarningDismiss={(target) => dismissWarning(action.id, target)}
      onChange={updateAction}
      onReject={() => setItemReviewStatus('actions', action.id, 'rejected')}
      onRestore={() => setItemReviewStatus('actions', action.id, 'active')}
      relatedContext={
        <RelatedContextPanel
          panelId={`action-${action.id}`}
          actionId={action.id}
          related={related}
          instanceKeyPrefix={`${action.id}::`}
          onDecisionChange={updateDecision}
          onRiskChange={updateRisk}
          onQuestionChange={updateQuestion}
          onAdd={(category, id) =>
            setRelatedContextLink(category, id, action.id, true)
          }
          onRemove={(category, id) =>
            setRelatedContextLink(category, id, action.id, false)
          }
          onAddAll={() => addAllRelatedContext(action.id)}
          onRemoveAll={() => removeAllRelatedContext(action.id)}
        />
      }
    />
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Heading
        variant="section"
        title="Meeting Analysis"
        subtitle="Review actions with their related context."
      />

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1,
          position: 'sticky',
          top: 0,
          zIndex: (theme) => theme.zIndex.appBar,
          py: 1.5,
          mx: -0.5,
          px: 0.5,
          bgcolor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
          alignItems: 'center',
        }}
        role="navigation"
        aria-label="Review sections"
      >
        <Chip
          label={`Actions (${grouped.actionsWithRelated.length})`}
          size="small"
          clickable
          onClick={() => navigateToSection('review-section-actions')}
          sx={chipSx}
        />
      </Box>

      {validation.warnings?.length > 0 && (
        <Alert severity="warning">
          {validation.warnings.map((message) => {
            const hasTarget = parseValidationWarning(message) !== null;
            return hasTarget ? (
              <Box key={message}>
                <Button
                  variant="text"
                  color="inherit"
                  size="small"
                  onClick={() => handleWarningClick(message)}
                  aria-label={`Go to field: ${message}`}
                  sx={{
                    p: 0,
                    minWidth: 0,
                    textAlign: 'left',
                    justifyContent: 'flex-start',
                    textTransform: 'none',
                    fontWeight: 400,
                    textDecoration: 'underline',
                  }}
                >
                  {message}
                </Button>
              </Box>
            ) : (
              <Typography key={message} variant="body2" component="div">
                {message}
              </Typography>
            );
          })}
        </Alert>
      )}

      <CategorySection
        id="review-section-actions"
        title="Actions"
        count={grouped.actionsWithRelated.length}
        emptyMessage="No action items."
      >
        {grouped.actionsWithRelated.map(renderActionCard)}
      </CategorySection>

      <Box sx={{ display: 'grid', gap: 2 }}>
        {modelInfo && <AnalysisModelInfo modelInfo={modelInfo} />}
        <AnalysisUsageStats usage={usage} cost={cost} />
      </Box>
    </Box>
  );
};
