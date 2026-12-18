import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  TextField,
  Typography,
} from '@eleks-ui/components';
import {
  applyDescriptionListEdit,
  formatCriteriaDescriptions,
} from '../../helpers/acceptanceCriteriaList';
import { EvidenceBlock } from './EvidenceBlock';
import type {
  ReviewableAcceptanceCriterion,
  ReviewStatus,
} from '../../types/meetingDraft';

interface AcceptanceCriteriaCardProps {
  actionId: string;
  /** Human-readable Action name used in button accessible labels. */
  actionLabel: string;
  criteria: ReviewableAcceptanceCriterion[];
  disabled?: boolean;
  /** The Action's own quote; criteria evidence identical to it is not repeated. */
  actionEvidenceQuote?: string;
  /** Warning highlight set when a validation warning points at this card. */
  highlighted?: boolean;
  /** The user focused something inside this card (clears the warning highlight). */
  onTouch?: () => void;
  onChange: (criteria: ReviewableAcceptanceCriterion[]) => void;
}

export const AcceptanceCriteriaCard = ({
  actionId,
  actionLabel,
  criteria,
  disabled = false,
  actionEvidenceQuote = '',
  highlighted = false,
  onTouch,
  onChange,
}: AcceptanceCriteriaCardProps) => {
  // Local text keeps the caret and in-progress lines stable while typing;
  // every change is also pushed to the wizard state through onChange.
  const [descriptionText, setDescriptionText] = useState(() =>
    formatCriteriaDescriptions(criteria),
  );

  const isRejected = criteria.every(
    (criterion) => criterion.reviewStatus === 'rejected',
  );
  const readOnly = disabled || isRejected;

  // Read-only: distinct quotes only, minus the one the Action card already shows.
  const shownQuote = actionEvidenceQuote.trim();
  const evidenceQuotes = [
    ...new Set(
      criteria
        .map((criterion) => criterion.evidence.quote.trim())
        .filter((quote) => quote.length > 0 && quote !== shownQuote),
    ),
  ];

  const setReviewStatus = (reviewStatus: ReviewStatus) => {
    onChange(criteria.map((criterion) => ({ ...criterion, reviewStatus })));
  };

  return (
    <Card
      id={`action-${actionId}-acceptance-criteria`}
      variant="outlined"
      onFocusCapture={onTouch}
      sx={{
        ...(readOnly ? { opacity: 0.65, bgcolor: 'action.hover' } : {}),
        ...(highlighted ? { borderColor: 'warning.main', boxShadow: 1 } : {}),
      }}
    >
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            flexWrap: 'wrap',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexWrap: 'wrap',
            }}
          >
            <Typography variant="subtitle2" color="text.secondary">
              Acceptance Criteria
            </Typography>
            {isRejected && (
              <Chip label="Rejected" size="small" variant="outlined" />
            )}
          </Box>
          {isRejected ? (
            <Button
              size="small"
              variant="outlined"
              disabled={disabled}
              onClick={() => setReviewStatus('active')}
              aria-label={`Restore acceptance criteria for ${actionLabel}`}
            >
              Restore
            </Button>
          ) : (
            <Button
              size="small"
              variant="text"
              color="inherit"
              disabled={disabled}
              onClick={() => setReviewStatus('rejected')}
              aria-label={`Reject acceptance criteria for ${actionLabel}`}
            >
              Reject
            </Button>
          )}
        </Box>

        <TextField
          label="Description"
          fullWidth
          multiline
          minRows={3}
          value={descriptionText}
          disabled={readOnly}
          helperText="One criterion per line."
          onChange={(event) => {
            const text = event.target.value;
            setDescriptionText(text);
            onChange(applyDescriptionListEdit(criteria, text, actionId));
          }}
        />

        {evidenceQuotes.length > 0 && <EvidenceBlock quotes={evidenceQuotes} />}
      </CardContent>
    </Card>
  );
};
