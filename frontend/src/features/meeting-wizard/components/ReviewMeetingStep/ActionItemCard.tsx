import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from '@eleks-ui/components';
import type { ReactNode } from 'react';
import { PRIORITY_OPTIONS } from '../../constants/ticket';
import {
  formatActionStatusLabel,
  getActionStatusHelpText,
} from '../../helpers/formatActionStatus';
import type {
  EditableActionDraft,
  ReviewableAcceptanceCriterion,
  TicketPriority,
} from '../../types/meetingDraft';
import { EditableAcceptanceCriterionCard } from './EditableAcceptanceCriterionCard';
import { EvidenceBlock } from './EvidenceBlock';

interface ActionItemCardProps {
  action: EditableActionDraft;
  summaryError?: string;
  descriptionError?: string;
  onChange: (action: EditableActionDraft) => void;
  onReject?: () => void;
  onRestore?: () => void;
  /** Nested related outcomes (rendered from canonical draft state). */
  relatedContext?: ReactNode;
}

export const ActionItemCard = ({
  action,
  summaryError,
  descriptionError,
  onChange,
  onReject,
  onRestore,
  relatedContext,
}: ActionItemCardProps) => {
  const isRejected = action.reviewStatus === 'rejected';
  const statusLabel = formatActionStatusLabel(action.status);
  const statusHelp = getActionStatusHelpText(action.status);
  const statusColor = action.status === 'confirmed' ? 'success' : 'warning';
  const readOnly = isRejected;
  const hasUnresolvedGaps =
    !isRejected &&
    (action.status === 'candidate' || action.missingInformation.length > 0);

  const handleResolve = () => {
    onChange({
      ...action,
      status: 'confirmed',
      missingInformation: [],
    });
  };

  const updateCriterion = (updated: ReviewableAcceptanceCriterion) => {
    onChange({
      ...action,
      acceptanceCriteria: action.acceptanceCriteria.map((criterion) =>
        criterion.id === updated.id ? updated : criterion,
      ),
    });
  };

  const setCriterionReviewStatus = (
    criterionId: string,
    reviewStatus: ReviewableAcceptanceCriterion['reviewStatus'],
  ) => {
    onChange({
      ...action,
      acceptanceCriteria: action.acceptanceCriteria.map((criterion) =>
        criterion.id === criterionId
          ? { ...criterion, reviewStatus }
          : criterion,
      ),
    });
  };

  return (
    <Card
      variant="outlined"
      sx={
        isRejected
          ? {
              opacity: 0.65,
              bgcolor: 'action.hover',
            }
          : undefined
      }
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
            <Tooltip title={statusHelp}>
              <span>
                <Chip label={statusLabel} color={statusColor} size="small" />
              </span>
            </Tooltip>
            {isRejected && (
              <Chip label="Rejected" size="small" variant="outlined" />
            )}
            {action.missingInformation.length > 0 && !isRejected && (
              <Typography variant="caption" color="warning.main">
                Missing: {action.missingInformation.join(', ')}
              </Typography>
            )}
            {hasUnresolvedGaps && (
              <Button
                size="small"
                variant="outlined"
                color="warning"
                onClick={handleResolve}
                aria-label={`Resolve warnings for action ${action.summary || action.id}`}
              >
                Resolve
              </Button>
            )}
          </Box>

          {isRejected && onRestore ? (
            <Button
              size="small"
              variant="outlined"
              onClick={onRestore}
              aria-label={`Restore action ${action.summary || action.id}`}
            >
              Restore
            </Button>
          ) : onReject ? (
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={onReject}
              aria-label={`Reject action ${action.summary || action.id}`}
            >
              Reject
            </Button>
          ) : null}
        </Box>

        <TextField
          label="Summary"
          required={!readOnly}
          fullWidth
          value={action.summary}
          disabled={readOnly}
          onChange={(event) =>
            onChange({
              ...action,
              summary: event.target.value,
            })
          }
          error={!readOnly && Boolean(summaryError)}
          helperText={!readOnly ? summaryError : undefined}
        />

        <TextField
          label="Description"
          required={!readOnly}
          fullWidth
          multiline
          minRows={3}
          value={action.description}
          disabled={readOnly}
          onChange={(event) =>
            onChange({
              ...action,
              description: event.target.value,
            })
          }
          error={!readOnly && Boolean(descriptionError)}
          helperText={!readOnly ? descriptionError : undefined}
        />

        <TextField
          label="Owner"
          fullWidth
          value={action.ownerName ?? ''}
          placeholder="Unassigned"
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...action,
              ownerName: value.trim().length === 0 ? null : value,
            });
          }}
        />

        <TextField
          label="Due Date"
          fullWidth
          value={action.dueDateText ?? ''}
          placeholder="e.g. Friday, tomorrow, next week"
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...action,
              dueDateText: value.trim().length === 0 ? null : value,
            });
          }}
          helperText={
            readOnly
              ? undefined
              : 'Relative wording from the transcript is preserved.'
          }
        />

        <TextField
          select
          label="Priority"
          fullWidth
          value={action.priority ?? ''}
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...action,
              priority: value === '' ? null : (value as TicketPriority),
            });
          }}
        >
          {PRIORITY_OPTIONS.map((option) => (
            <MenuItem key={option.label} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>

        {action.acceptanceCriteria.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Typography variant="subtitle2" color="text.secondary">
              Acceptance Criteria
            </Typography>
            {action.acceptanceCriteria.map((criterion) => (
              <EditableAcceptanceCriterionCard
                key={criterion.id}
                criterion={criterion}
                onChange={updateCriterion}
                onReject={() =>
                  setCriterionReviewStatus(criterion.id, 'rejected')
                }
                onRestore={() =>
                  setCriterionReviewStatus(criterion.id, 'active')
                }
              />
            ))}
          </Box>
        )}

        <EvidenceBlock quote={action.evidenceQuote} />

        {relatedContext}
      </CardContent>
    </Card>
  );
};
