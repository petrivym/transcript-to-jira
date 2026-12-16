import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Typography,
} from '@eleks-ui/components';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { ReactNode } from 'react';
import type { RelatedOutcomesGroup } from '../../helpers/groupOutcomesByAction';
import { relatedGroupHasItems } from '../../helpers/groupOutcomesByAction';
import type {
  ReviewableDecision,
  ReviewableOpenQuestion,
  ReviewableRisk,
} from '../../types/meetingDraft';
import { EditableDecisionCard } from './EditableDecisionCard';
import { EditableOpenQuestionCard } from './EditableOpenQuestionCard';
import { EditableRiskCard } from './EditableRiskCard';

interface RelatedContextPanelProps {
  /** Unique suffix for accordion a11y ids (e.g. action id). */
  panelId: string;
  related: RelatedOutcomesGroup;
  defaultExpanded?: boolean;
  onDecisionChange: (decision: ReviewableDecision) => void;
  onRiskChange: (risk: ReviewableRisk) => void;
  onQuestionChange: (question: ReviewableOpenQuestion) => void;
  onDecisionReject: (id: string) => void;
  onRiskReject: (id: string) => void;
  onQuestionReject: (id: string) => void;
  onDecisionRestore: (id: string) => void;
  onRiskRestore: (id: string) => void;
  onQuestionRestore: (id: string) => void;
  /** Prefix React keys when the same outcome can appear under multiple actions. */
  instanceKeyPrefix?: string;
}

const CategoryBlock = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
    <Typography variant="subtitle2" color="text.secondary">
      {title}
    </Typography>
    {children}
  </Box>
);

export const RelatedContextPanel = ({
  panelId,
  related,
  defaultExpanded = true,
  onDecisionChange,
  onRiskChange,
  onQuestionChange,
  onDecisionReject,
  onRiskReject,
  onQuestionReject,
  onDecisionRestore,
  onRiskRestore,
  onQuestionRestore,
  instanceKeyPrefix = '',
}: RelatedContextPanelProps) => {
  if (!relatedGroupHasItems(related)) {
    return null;
  }

  const relatedCount =
    related.decisions.length +
    related.risks.length +
    related.openQuestions.length;

  return (
    <Accordion
      disableGutters
      defaultExpanded={defaultExpanded}
      sx={{
        mt: 1,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        '&:before': { display: 'none' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        aria-controls={`${panelId}-related-content`}
        id={`${panelId}-related-header`}
      >
        <Typography variant="subtitle2">
          Related Context ({relatedCount})
        </Typography>
      </AccordionSummary>
      <AccordionDetails
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0 }}
      >
        {related.decisions.length > 0 && (
          <CategoryBlock title="Decisions">
            {related.decisions.map((decision) => (
              <EditableDecisionCard
                key={`${instanceKeyPrefix}${decision.id}`}
                decision={decision}
                onChange={onDecisionChange}
                onReject={() => onDecisionReject(decision.id)}
                onRestore={() => onDecisionRestore(decision.id)}
              />
            ))}
          </CategoryBlock>
        )}
        {related.risks.length > 0 && (
          <CategoryBlock title="Risks & Blockers">
            {related.risks.map((risk) => (
              <EditableRiskCard
                key={`${instanceKeyPrefix}${risk.id}`}
                risk={risk}
                onChange={onRiskChange}
                onReject={() => onRiskReject(risk.id)}
                onRestore={() => onRiskRestore(risk.id)}
              />
            ))}
          </CategoryBlock>
        )}
        {related.openQuestions.length > 0 && (
          <CategoryBlock title="Open Questions">
            {related.openQuestions.map((question) => (
              <EditableOpenQuestionCard
                key={`${instanceKeyPrefix}${question.id}`}
                question={question}
                onChange={onQuestionChange}
                onReject={() => onQuestionReject(question.id)}
                onRestore={() => onQuestionRestore(question.id)}
              />
            ))}
          </CategoryBlock>
        )}
      </AccordionDetails>
    </Accordion>
  );
};
