import {
  Alert,
  Box,
  Chip,
  Heading,
  Typography,
} from '@eleks-ui/components';
import type {
  ClaudeCostEstimate,
  ClaudeModelInfo,
  ClaudeUsageStats,
} from '../../../../shared/api';
import { getActionFieldErrors } from '../../helpers/isMeetingDraftReady';
import type {
  AnalysisValidation,
  EditableActionDraft,
  MeetingAnalysisDraft,
} from '../../types/meetingDraft';
import { AnalysisModelInfo } from '../AnalysisModelInfo/AnalysisModelInfo';
import { AnalysisUsageStats } from '../AnalysisUsageStats/AnalysisUsageStats';
import { ActionItemCard } from './ActionItemCard';
import { CategorySection } from './CategorySection';
import { ReadOnlyItemCard } from './ReadOnlyItemCard';

interface ReviewMeetingStepProps {
  draft: MeetingAnalysisDraft;
  validation: AnalysisValidation;
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
  modelInfo?: ClaudeModelInfo;
  showFieldErrors: boolean;
  onChange: (draft: MeetingAnalysisDraft) => void;
}

export const ReviewMeetingStep = ({
  draft,
  validation,
  usage,
  cost,
  modelInfo,
  showFieldErrors,
  onChange,
}: ReviewMeetingStepProps) => {
  const fieldErrors = showFieldErrors ? getActionFieldErrors(draft) : {};

  const updateAction = (updated: EditableActionDraft) => {
    onChange({
      ...draft,
      actions: draft.actions.map((action) =>
        action.id === updated.id ? updated : action,
      ),
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Heading
        variant="section"
        title="Meeting Analysis"
        subtitle="Review extracted outcomes. Action items are editable; other categories are read-only."
      />

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Chip label={`Actions (${draft.actions.length})`} size="small" />
        <Chip label={`Decisions (${draft.decisions.length})`} size="small" />
        <Chip
          label={`Risks & Blockers (${draft.risks.length})`}
          size="small"
        />
        <Chip
          label={`Open Questions (${draft.openQuestions.length})`}
          size="small"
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
        title="Actions"
        count={draft.actions.length}
        emptyMessage="No action items were identified in this meeting."
      >
        {draft.actions.map((action) => (
          <ActionItemCard
            key={action.id}
            action={action}
            showFieldErrors={showFieldErrors}
            summaryError={fieldErrors[action.id]?.summary}
            descriptionError={fieldErrors[action.id]?.description}
            onChange={updateAction}
          />
        ))}
      </CategorySection>

      <CategorySection
        title="Decisions"
        count={draft.decisions.length}
        emptyMessage="No decisions were identified in this meeting."
      >
        {draft.decisions.map((decision, index) => (
          <ReadOnlyItemCard
            key={`decision-${index}`}
            title={decision.summary}
            fields={[
              { label: 'Description', value: decision.description },
              { label: 'Context', value: decision.context },
            ]}
            evidenceQuote={decision.evidence.quote}
          />
        ))}
      </CategorySection>

      <CategorySection
        title="Risks & Blockers"
        count={draft.risks.length}
        emptyMessage="No risks or blockers were identified in this meeting."
      >
        {draft.risks.map((risk, index) => (
          <ReadOnlyItemCard
            key={`risk-${index}`}
            title={risk.description}
            fields={[{ label: 'Impact', value: risk.impact }]}
            evidenceQuote={risk.evidence.quote}
          />
        ))}
      </CategorySection>

      <CategorySection
        title="Open Questions"
        count={draft.openQuestions.length}
        emptyMessage="No open questions were identified in this meeting."
      >
        {draft.openQuestions.map((question, index) => (
          <ReadOnlyItemCard
            key={`question-${index}`}
            title={question.question}
            fields={[
              { label: 'Context', value: question.context },
              {
                label: 'Related action',
                value: question.relatedActionSummary,
              },
            ]}
            evidenceQuote={question.evidence.quote}
          />
        ))}
      </CategorySection>

      <Box sx={{ display: 'grid', gap: 2 }}>
        {modelInfo && <AnalysisModelInfo modelInfo={modelInfo} />}
        <AnalysisUsageStats usage={usage} cost={cost} />
      </Box>
    </Box>
  );
};
