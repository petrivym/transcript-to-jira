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
  applyEvidenceListEdit,
  formatCriteriaDescriptions,
  formatCriteriaEvidence,
} from '../../helpers/acceptanceCriteriaList';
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
  /** Warning highlight set when a validation warning points at this card. */
  highlighted?: boolean;
  onChange: (criteria: ReviewableAcceptanceCriterion[]) => void;
}

export const AcceptanceCriteriaCard = ({
  actionId,
  actionLabel,
  criteria,
  disabled = false,
  highlighted = false,
  onChange,
}: AcceptanceCriteriaCardProps) => {
  // Local text keeps the caret and in-progress lines stable while typing;
  // every change is also pushed to the wizard state through onChange.
  const [descriptionText, setDescriptionText] = useState(() =>
    formatCriteriaDescriptions(criteria),
  );
  const [evidenceText, setEvidenceText] = useState(() =>
    formatCriteriaEvidence(criteria),
  );

  const isRejected = criteria.every(
    (criterion) => criterion.reviewStatus === 'rejected',
  );
  const readOnly = disabled || isRejected;

  const setReviewStatus = (reviewStatus: ReviewStatus) => {
    onChange(criteria.map((criterion) => ({ ...criterion, reviewStatus })));
  };

  return (
    <Card
      id={`action-${actionId}-acceptance-criteria`}
      variant="outlined"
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

        <TextField
          label="Evidence"
          fullWidth
          multiline
          minRows={3}
          value={evidenceText}
          disabled={readOnly}
          helperText="Transcript quotes, one per line, in the same order as the criteria."
          onChange={(event) => {
            const text = event.target.value;
            setEvidenceText(text);
            onChange(applyEvidenceListEdit(criteria, text, actionId));
          }}
        />
      </CardContent>
    </Card>
  );
};
