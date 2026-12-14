import { useEffect, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  Heading,
  Typography,
} from '@eleks-ui/components';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type {
  ClaudeCostEstimate,
  ClaudeModelInfo,
  ClaudeUsageStats,
} from '../../../../shared/api';
import { formatActionsForClipboard } from '../../helpers/formatActionsForClipboard';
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

interface ReviewMeetingStepProps {
  draft: MeetingAnalysisDraft;
  validation: AnalysisValidation;
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
  modelInfo?: ClaudeModelInfo;
  showFieldErrors: boolean;
  onChange: (draft: MeetingAnalysisDraft) => void;
}

type ReviewSectionId =
  | 'review-section-actions'
  | 'review-section-decisions'
  | 'review-section-risks'
  | 'review-section-questions'
  | 'review-section-rejected';

type ExpandableSection = 'decisions' | 'risks' | 'questions' | 'rejected';

type RejectableCategory = 'actions' | 'decisions' | 'risks' | 'openQuestions';

const chipSx = { cursor: 'pointer' } as const;

export const ReviewMeetingStep = ({
  draft,
  validation,
  usage,
  cost,
  modelInfo,
  showFieldErrors,
  onChange,
}: ReviewMeetingStepProps) => {
  const [expandedSections, setExpandedSections] = useState({
    decisions: true,
    risks: true,
    questions: true,
    rejected: false,
  });
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([]);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const fieldErrors = showFieldErrors ? getActionFieldErrors(draft) : {};

  const activeActions = draft.actions.filter(
    (item) => item.reviewStatus === 'active',
  );
  const activeDecisions = draft.decisions.filter(
    (item) => item.reviewStatus === 'active',
  );
  const activeRisks = draft.risks.filter(
    (item) => item.reviewStatus === 'active',
  );
  const activeQuestions = draft.openQuestions.filter(
    (item) => item.reviewStatus === 'active',
  );

  const rejectedActions = draft.actions.filter(
    (item) => item.reviewStatus === 'rejected',
  );
  const rejectedDecisions = draft.decisions.filter(
    (item) => item.reviewStatus === 'rejected',
  );
  const rejectedRisks = draft.risks.filter(
    (item) => item.reviewStatus === 'rejected',
  );
  const rejectedQuestions = draft.openQuestions.filter(
    (item) => item.reviewStatus === 'rejected',
  );
  const rejectedCount =
    rejectedActions.length +
    rejectedDecisions.length +
    rejectedRisks.length +
    rejectedQuestions.length;

  useEffect(() => {
    const activeIds = new Set(
      draft.actions
        .filter((action) => action.reviewStatus === 'active')
        .map((action) => action.id),
    );
    setSelectedActionIds((prev) => prev.filter((id) => activeIds.has(id)));
  }, [draft.actions]);

  const navigateToSection = (
    sectionId: ReviewSectionId,
    expandKey?: ExpandableSection,
  ) => {
    if (expandKey) {
      setExpandedSections((prev) => ({ ...prev, [expandKey]: true }));
    }

    const scrollToTarget = () => {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    };

    window.setTimeout(scrollToTarget, expandKey ? 80 : 0);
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

  const setActionSelected = (id: string, selected: boolean) => {
    setSelectedActionIds((prev) => {
      if (selected) {
        return prev.includes(id) ? prev : [...prev, id];
      }
      return prev.filter((itemId) => itemId !== id);
    });
  };

  const handleCopySelected = async () => {
    const selectedActions = activeActions.filter((action) =>
      selectedActionIds.includes(action.id),
    );
    if (selectedActions.length === 0) {
      return;
    }

    const text = formatActionsForClipboard(selectedActions);
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback(
        `Copied ${selectedActions.length} action${selectedActions.length === 1 ? '' : 's'} to clipboard.`,
      );
    } catch {
      setCopyFeedback('Could not copy to clipboard. Please try again.');
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Heading
        variant="section"
        title="Meeting Analysis"
        subtitle="Review and edit extracted outcomes. Select actions to copy. Reject items you do not want to keep."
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
          label={`Actions (${activeActions.length})`}
          size="small"
          clickable
          onClick={() => navigateToSection('review-section-actions')}
          sx={chipSx}
        />
        <Chip
          label={`Decisions (${activeDecisions.length})`}
          size="small"
          clickable
          onClick={() =>
            navigateToSection('review-section-decisions', 'decisions')
          }
          sx={chipSx}
        />
        <Chip
          label={`Risks & Blockers (${activeRisks.length})`}
          size="small"
          clickable
          onClick={() => navigateToSection('review-section-risks', 'risks')}
          sx={chipSx}
        />
        <Chip
          label={`Open Questions (${activeQuestions.length})`}
          size="small"
          clickable
          onClick={() =>
            navigateToSection('review-section-questions', 'questions')
          }
          sx={chipSx}
        />
        {rejectedCount > 0 && (
          <Chip
            label={`Rejected (${rejectedCount})`}
            size="small"
            variant="outlined"
            clickable
            onClick={() =>
              navigateToSection('review-section-rejected', 'rejected')
            }
            sx={chipSx}
          />
        )}
        <Button
          size="small"
          variant="outlined"
          disabled={selectedActionIds.length === 0}
          onClick={() => {
            void handleCopySelected();
          }}
          aria-label="Copy selected action items"
          sx={{ ml: { xs: 0, sm: 'auto' } }}
        >
          Copy selected ({selectedActionIds.length})
        </Button>
      </Box>

      {copyFeedback && (
        <Alert severity="success" onClose={() => setCopyFeedback(null)}>
          {copyFeedback}
        </Alert>
      )}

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
        count={activeActions.length}
        emptyMessage="No active action items."
      >
        {activeActions.map((action) => (
          <ActionItemCard
            key={action.id}
            action={action}
            showFieldErrors={showFieldErrors}
            summaryError={fieldErrors[action.id]?.summary}
            descriptionError={fieldErrors[action.id]?.description}
            selected={selectedActionIds.includes(action.id)}
            onSelectedChange={(selected) =>
              setActionSelected(action.id, selected)
            }
            onChange={updateAction}
            onReject={() =>
              setItemReviewStatus('actions', action.id, 'rejected')
            }
          />
        ))}
      </CategorySection>

      <CategorySection
        id="review-section-decisions"
        title="Decisions"
        count={activeDecisions.length}
        emptyMessage="No active decisions."
        collapsible
        expanded={expandedSections.decisions}
        onExpandedChange={(expanded) =>
          setExpandedSections((prev) => ({ ...prev, decisions: expanded }))
        }
      >
        {activeDecisions.map((decision) => (
          <EditableDecisionCard
            key={decision.id}
            decision={decision}
            onChange={updateDecision}
            onReject={() =>
              setItemReviewStatus('decisions', decision.id, 'rejected')
            }
          />
        ))}
      </CategorySection>

      <CategorySection
        id="review-section-risks"
        title="Risks & Blockers"
        count={activeRisks.length}
        emptyMessage="No active risks or blockers."
        collapsible
        expanded={expandedSections.risks}
        onExpandedChange={(expanded) =>
          setExpandedSections((prev) => ({ ...prev, risks: expanded }))
        }
      >
        {activeRisks.map((risk) => (
          <EditableRiskCard
            key={risk.id}
            risk={risk}
            onChange={updateRisk}
            onReject={() => setItemReviewStatus('risks', risk.id, 'rejected')}
          />
        ))}
      </CategorySection>

      <CategorySection
        id="review-section-questions"
        title="Open Questions"
        count={activeQuestions.length}
        emptyMessage="No active open questions."
        collapsible
        expanded={expandedSections.questions}
        onExpandedChange={(expanded) =>
          setExpandedSections((prev) => ({ ...prev, questions: expanded }))
        }
      >
        {activeQuestions.map((question) => (
          <EditableOpenQuestionCard
            key={question.id}
            question={question}
            onChange={updateQuestion}
            onReject={() =>
              setItemReviewStatus('openQuestions', question.id, 'rejected')
            }
          />
        ))}
      </CategorySection>

      {rejectedCount > 0 && (
        <Accordion
          id="review-section-rejected"
          disableGutters
          expanded={expandedSections.rejected}
          onChange={(_event, expanded) =>
            setExpandedSections((prev) => ({ ...prev, rejected: expanded }))
          }
          sx={{ scrollMarginTop: 72 }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls="rejected-items-content"
            id="rejected-items-header"
          >
            <Typography variant="subtitle1">
              Rejected items ({rejectedCount})
            </Typography>
          </AccordionSummary>
          <AccordionDetails
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            {rejectedActions.map((action) => (
              <ActionItemCard
                key={action.id}
                action={action}
                showFieldErrors={false}
                onChange={updateAction}
                onRestore={() =>
                  setItemReviewStatus('actions', action.id, 'active')
                }
              />
            ))}
            {rejectedDecisions.map((decision) => (
              <EditableDecisionCard
                key={decision.id}
                decision={decision}
                onChange={updateDecision}
                onRestore={() =>
                  setItemReviewStatus('decisions', decision.id, 'active')
                }
              />
            ))}
            {rejectedRisks.map((risk) => (
              <EditableRiskCard
                key={risk.id}
                risk={risk}
                onChange={updateRisk}
                onRestore={() =>
                  setItemReviewStatus('risks', risk.id, 'active')
                }
              />
            ))}
            {rejectedQuestions.map((question) => (
              <EditableOpenQuestionCard
                key={question.id}
                question={question}
                onChange={updateQuestion}
                onRestore={() =>
                  setItemReviewStatus('openQuestions', question.id, 'active')
                }
              />
            ))}
          </AccordionDetails>
        </Accordion>
      )}

      <Box sx={{ display: 'grid', gap: 2 }}>
        {modelInfo && <AnalysisModelInfo modelInfo={modelInfo} />}
        <AnalysisUsageStats usage={usage} cost={cost} />
      </Box>
    </Box>
  );
};
