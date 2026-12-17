import { useEffect, useMemo, useState } from 'react';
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
  relatedGroupHasItems,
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
import { EditableDecisionCard } from './EditableDecisionCard';
import { EditableOpenQuestionCard } from './EditableOpenQuestionCard';
import { EditableRiskCard } from './EditableRiskCard';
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

type ReviewSectionId =
  'review-section-actions' | 'review-section-meeting-level';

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
  const [meetingLevelExpanded, setMeetingLevelExpanded] = useState(true);
  const [highlight, setHighlight] = useState<{
    actionId: string;
    target: ActionHighlightTarget;
  } | null>(null);

  // The warning highlight is temporary: it clears on blur and after a few seconds.
  useEffect(() => {
    if (!highlight) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => setHighlight(null), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [highlight]);

  /** Jump to the Action field a validation warning is about and highlight it. */
  const handleWarningClick = (message: string) => {
    const parsed = parseValidationWarning(message);
    const action = parsed
      ? draft.actions.find((item) => item.id === parsed.actionId)
      : undefined;
    if (!parsed || !action) {
      return;
    }

    // Criteria dropped entirely leave no card to point at: fall back to the Action.
    const target: ActionHighlightTarget =
      parsed.target === 'acceptanceCriteria' &&
      action.acceptanceCriteria.length === 0
        ? 'card'
        : parsed.target;

    setHighlight({ actionId: action.id, target });

    const targetId =
      target === 'card'
        ? `action-card-${action.id}`
        : target === 'acceptanceCriteria'
          ? `action-${action.id}-acceptance-criteria`
          : `action-${action.id}-${target}`;

    window.setTimeout(() => {
      const element = document.getElementById(targetId);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (target !== 'card' && target !== 'acceptanceCriteria') {
        element?.focus({ preventScroll: true });
      }
    }, 0);
  };

  const fieldErrors = getActionFieldErrors(draft);
  const grouped = useMemo(() => groupOutcomesByAction(draft), [draft]);

  const visibleActions = grouped.actionsWithRelated.map((item) => item.action);
  const activeActions = visibleActions.filter(
    (action) => action.reviewStatus === 'active',
  );
  const meetingLevelCount =
    grouped.meetingLevel.decisions.length +
    grouped.meetingLevel.risks.length +
    grouped.meetingLevel.openQuestions.length;

  const navigateToSection = (sectionId: ReviewSectionId) => {
    if (sectionId === 'review-section-meeting-level') {
      setMeetingLevelExpanded(true);
    }

    window.setTimeout(
      () => {
        document.getElementById(sectionId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      },
      sectionId === 'review-section-meeting-level' ? 80 : 0,
    );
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

  const actionLinkOptions = activeActions.map((action) => ({
    id: action.id,
    summary: action.summary,
  }));

  const linkDecisionToAction = (decisionId: string, actionId: string) => {
    onChange({
      ...draft,
      decisions: draft.decisions.map((decision) =>
        decision.id === decisionId
          ? { ...decision, relatedActionIds: [actionId] }
          : decision,
      ),
    });
  };

  const linkQuestionToAction = (questionId: string, actionId: string) => {
    const actionSummary =
      activeActions.find((action) => action.id === actionId)?.summary ?? null;
    onChange({
      ...draft,
      openQuestions: draft.openQuestions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              relatedActionIds: [actionId],
              relatedActionSummary: actionSummary,
            }
          : question,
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
          ? updateActionLinks(draft.openQuestions, matchesId, actionId, attached)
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
      decisions: updateActionLinks(draft.decisions, isAttached, actionId, false),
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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Heading
        variant="section"
        title="Meeting Analysis"
        subtitle="Review actions with their related context. Meeting-level outcomes are listed separately."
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
          label={`Actions (${visibleActions.length})`}
          size="small"
          clickable
          onClick={() => navigateToSection('review-section-actions')}
          sx={chipSx}
        />
        <Chip
          label={`Meeting-level (${meetingLevelCount})`}
          size="small"
          clickable
          onClick={() => navigateToSection('review-section-meeting-level')}
          sx={chipSx}
        />
      </Box>

      {validation.errors.length > 0 && (
        <Alert severity="error">
          {validation.errors.map((message) => (
            <Typography key={message} variant="body2" component="div">
              {message}
            </Typography>
          ))}
        </Alert>
      )}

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
        count={visibleActions.length}
        emptyMessage="No action items."
      >
        {grouped.actionsWithRelated.map(({ action, related }) => (
          <ActionItemCard
            key={action.id}
            action={action}
            jiraUsers={jiraUsers.users}
            jiraUsersLoading={jiraUsers.isLoading}
            jiraUsersError={jiraUsers.error}
            summaryError={fieldErrors[action.id]?.summary}
            descriptionError={fieldErrors[action.id]?.description}
            highlightedTarget={
              highlight?.actionId === action.id ? highlight.target : undefined
            }
            onHighlightClear={() => setHighlight(null)}
            onChange={updateAction}
            onReject={() =>
              setItemReviewStatus('actions', action.id, 'rejected')
            }
            onRestore={() =>
              setItemReviewStatus('actions', action.id, 'active')
            }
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
        ))}
      </CategorySection>

      <CategorySection
        id="review-section-meeting-level"
        title="Meeting-level Outcomes"
        count={meetingLevelCount}
        emptyMessage="No meeting-level outcomes. All Decisions, Risks, and Open Questions are linked to Action Items."
        collapsible
        expanded={meetingLevelExpanded}
        onExpandedChange={setMeetingLevelExpanded}
      >
        {relatedGroupHasItems(grouped.meetingLevel) && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {grouped.meetingLevel.decisions.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Typography variant="subtitle1">Decisions</Typography>
                {grouped.meetingLevel.decisions.map((decision) => (
                  <EditableDecisionCard
                    key={decision.id}
                    decision={decision}
                    onChange={updateDecision}
                    actionLinkOptions={actionLinkOptions}
                    onLinkToAction={(actionId) =>
                      linkDecisionToAction(decision.id, actionId)
                    }
                  />
                ))}
              </Box>
            )}
            {grouped.meetingLevel.risks.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Typography variant="subtitle1">Risks & Blockers</Typography>
                {grouped.meetingLevel.risks.map((risk) => (
                  <EditableRiskCard
                    key={risk.id}
                    risk={risk}
                    onChange={updateRisk}
                  />
                ))}
              </Box>
            )}
            {grouped.meetingLevel.openQuestions.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Typography variant="subtitle1">Open Questions</Typography>
                {grouped.meetingLevel.openQuestions.map((question) => (
                  <EditableOpenQuestionCard
                    key={question.id}
                    question={question}
                    onChange={updateQuestion}
                    actionLinkOptions={actionLinkOptions}
                    onLinkToAction={(actionId) =>
                      linkQuestionToAction(question.id, actionId)
                    }
                  />
                ))}
              </Box>
            )}
          </Box>
        )}
      </CategorySection>

      <Box sx={{ display: 'grid', gap: 2 }}>
        {modelInfo && <AnalysisModelInfo modelInfo={modelInfo} />}
        <AnalysisUsageStats usage={usage} cost={cost} />
      </Box>
    </Box>
  );
};
