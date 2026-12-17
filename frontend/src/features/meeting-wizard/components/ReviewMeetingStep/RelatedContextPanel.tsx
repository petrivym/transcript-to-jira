import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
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
import { ReadOnlyItemCard } from './ReadOnlyItemCard';
import { RelatedContextItem } from './RelatedContextItem';

export type RelatedContextCategory = 'decisions' | 'risks' | 'openQuestions';

interface RelatedContextPanelProps {
  /** Unique suffix for accordion a11y ids (e.g. action id). */
  panelId: string;
  /** Action the context is attached to (an item is "added" when it lists this id). */
  actionId: string;
  /** Items attached to, or suggested for, this Action. */
  related: RelatedOutcomesGroup;
  defaultExpanded?: boolean;
  onDecisionChange: (decision: ReviewableDecision) => void;
  onRiskChange: (risk: ReviewableRisk) => void;
  onQuestionChange: (question: ReviewableOpenQuestion) => void;
  onAdd: (category: RelatedContextCategory, id: string) => void;
  onRemove: (category: RelatedContextCategory, id: string) => void;
  onAddAll: () => void;
  onRemoveAll: () => void;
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
  actionId,
  related,
  defaultExpanded = true,
  onDecisionChange,
  onRiskChange,
  onQuestionChange,
  onAdd,
  onRemove,
  onAddAll,
  onRemoveAll,
  instanceKeyPrefix = '',
}: RelatedContextPanelProps) => {
  if (!relatedGroupHasItems(related)) {
    return null;
  }

  const totalCount =
    related.decisions.length +
    related.risks.length +
    related.openQuestions.length;
  const addedCount =
    related.decisions.filter((item) => item.relatedActionIds.includes(actionId))
      .length +
    related.risks.filter((item) => item.relatedActionIds.includes(actionId))
      .length +
    related.openQuestions.filter((item) =>
      item.relatedActionIds.includes(actionId),
    ).length;
  const hasAvailableItems = addedCount < totalCount;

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
          Related Context ({addedCount} of {totalCount} added)
        </Typography>
      </AccordionSummary>
      <AccordionDetails
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0 }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          {hasAvailableItems ? (
            <Button
              size="small"
              variant="outlined"
              onClick={onAddAll}
              aria-label="Add all related context to this action"
            >
              Add All
            </Button>
          ) : (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={onRemoveAll}
              aria-label="Remove all related context from this action"
            >
              Remove All
            </Button>
          )}
        </Box>

        {related.decisions.length > 0 && (
          <CategoryBlock title="Decisions">
            {related.decisions.map((decision) => {
              const isAdded = decision.relatedActionIds.includes(actionId);
              return (
                <RelatedContextItem
                  key={`${instanceKeyPrefix}${decision.id}`}
                  isAdded={isAdded}
                  itemLabel={`decision ${decision.summary || decision.id}`}
                  onAdd={() => onAdd('decisions', decision.id)}
                  onRemove={() => onRemove('decisions', decision.id)}
                >
                  {isAdded ? (
                    <EditableDecisionCard
                      decision={decision}
                      onChange={onDecisionChange}
                    />
                  ) : (
                    <ReadOnlyItemCard
                      title={decision.summary || decision.id}
                      fields={[
                        { label: 'Description', value: decision.description },
                        { label: 'Context', value: decision.context },
                      ]}
                      evidenceQuote={decision.evidence.quote}
                    />
                  )}
                </RelatedContextItem>
              );
            })}
          </CategoryBlock>
        )}
        {related.risks.length > 0 && (
          <CategoryBlock title="Risks & Blockers">
            {related.risks.map((risk) => {
              const isAdded = risk.relatedActionIds.includes(actionId);
              return (
                <RelatedContextItem
                  key={`${instanceKeyPrefix}${risk.id}`}
                  isAdded={isAdded}
                  itemLabel={`risk ${risk.description || risk.id}`}
                  onAdd={() => onAdd('risks', risk.id)}
                  onRemove={() => onRemove('risks', risk.id)}
                >
                  {isAdded ? (
                    <EditableRiskCard risk={risk} onChange={onRiskChange} />
                  ) : (
                    <ReadOnlyItemCard
                      title={risk.description || risk.id}
                      fields={[
                        { label: 'Impact', value: risk.impact },
                        { label: 'Mitigation', value: risk.mitigation },
                        { label: 'Owner', value: risk.ownerName },
                      ]}
                      evidenceQuote={risk.evidence.quote}
                    />
                  )}
                </RelatedContextItem>
              );
            })}
          </CategoryBlock>
        )}
        {related.openQuestions.length > 0 && (
          <CategoryBlock title="Open Questions">
            {related.openQuestions.map((question) => {
              const isAdded = question.relatedActionIds.includes(actionId);
              return (
                <RelatedContextItem
                  key={`${instanceKeyPrefix}${question.id}`}
                  isAdded={isAdded}
                  itemLabel={`open question ${question.question || question.id}`}
                  onAdd={() => onAdd('openQuestions', question.id)}
                  onRemove={() => onRemove('openQuestions', question.id)}
                >
                  {isAdded ? (
                    <EditableOpenQuestionCard
                      question={question}
                      onChange={onQuestionChange}
                    />
                  ) : (
                    <ReadOnlyItemCard
                      title={question.question || question.id}
                      fields={[
                        { label: 'Context', value: question.context },
                        { label: 'Owner', value: question.ownerName },
                      ]}
                      evidenceQuote={question.evidence.quote}
                    />
                  )}
                </RelatedContextItem>
              );
            })}
          </CategoryBlock>
        )}
      </AccordionDetails>
    </Accordion>
  );
};
