import { useMemo, useState } from 'react';
import { Alert, Box, Chip, Heading, Typography } from '@eleks-ui/components';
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
import { RelatedContextPanel } from './RelatedContextPanel';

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

export const ReviewMeetingStep = ({
  draft,
  validation,
  usage,
  cost,
  modelInfo,
  onChange,
}: ReviewMeetingStepProps) => {
  const [meetingLevelExpanded, setMeetingLevelExpanded] = useState(true);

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

      {validation.warnings.length > 0 && (
        <Alert severity="warning">
          {validation.warnings.map((message) => (
            <Typography key={message} variant="body2" component="div">
              {message}
            </Typography>
          ))}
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
            summaryError={fieldErrors[action.id]?.summary}
            descriptionError={fieldErrors[action.id]?.description}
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
                related={related}
                instanceKeyPrefix={`${action.id}::`}
                onDecisionChange={updateDecision}
                onRiskChange={updateRisk}
                onQuestionChange={updateQuestion}
                onDecisionReject={(id) =>
                  setItemReviewStatus('decisions', id, 'rejected')
                }
                onRiskReject={(id) =>
                  setItemReviewStatus('risks', id, 'rejected')
                }
                onQuestionReject={(id) =>
                  setItemReviewStatus('openQuestions', id, 'rejected')
                }
                onDecisionRestore={(id) =>
                  setItemReviewStatus('decisions', id, 'active')
                }
                onRiskRestore={(id) =>
                  setItemReviewStatus('risks', id, 'active')
                }
                onQuestionRestore={(id) =>
                  setItemReviewStatus('openQuestions', id, 'active')
                }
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
                    onReject={() =>
                      setItemReviewStatus('decisions', decision.id, 'rejected')
                    }
                    onRestore={() =>
                      setItemReviewStatus('decisions', decision.id, 'active')
                    }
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
                    onReject={() =>
                      setItemReviewStatus('risks', risk.id, 'rejected')
                    }
                    onRestore={() =>
                      setItemReviewStatus('risks', risk.id, 'active')
                    }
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
                    onReject={() =>
                      setItemReviewStatus(
                        'openQuestions',
                        question.id,
                        'rejected',
                      )
                    }
                    onRestore={() =>
                      setItemReviewStatus(
                        'openQuestions',
                        question.id,
                        'active',
                      )
                    }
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
