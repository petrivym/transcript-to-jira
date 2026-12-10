import {
  Alert,
  Box,
  Heading,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from '@eleks-ui/components';
import type {
  ClaudeCostEstimate,
  ClaudeUsageStats,
} from '../../../../shared/api';
import { PRIORITY_OPTIONS } from '../../constants/ticket';
import type {
  AnalysisValidation,
  TicketDraft,
  TicketPriority,
} from '../../types/ticketDraft';
import { AnalysisUsageStats } from '../AnalysisUsageStats/AnalysisUsageStats';

interface ReviewTicketStepProps {
  draft: TicketDraft;
  validation: AnalysisValidation;
  usage: ClaudeUsageStats;
  cost: ClaudeCostEstimate;
  showFieldErrors: boolean;
  onChange: (draft: TicketDraft) => void;
}

export const ReviewTicketStep = ({
  draft,
  validation,
  usage,
  cost,
  showFieldErrors,
  onChange,
}: ReviewTicketStepProps) => {
  const summaryError =
    showFieldErrors && draft.summary.trim().length === 0
      ? 'Summary is required.'
      : undefined;
  const descriptionError =
    showFieldErrors && draft.description.trim().length === 0
      ? 'Description is required.'
      : undefined;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Heading
        variant="section"
        title="Review your Jira ticket"
        subtitle="Review and edit the ticket generated from your meeting transcript."
      />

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

      <TextField
        label="Summary"
        required
        fullWidth
        value={draft.summary}
        onChange={(event) =>
          onChange({
            ...draft,
            summary: event.target.value,
          })
        }
        error={Boolean(summaryError)}
        helperText={summaryError}
      />

      <TextField
        label="Description"
        required
        fullWidth
        multiline
        minRows={5}
        value={draft.description}
        onChange={(event) =>
          onChange({
            ...draft,
            description: event.target.value,
          })
        }
        error={Boolean(descriptionError)}
        helperText={descriptionError}
      />

      <TextField
        label="Due Date"
        fullWidth
        value={draft.dueDateText ?? ''}
        placeholder="e.g. Friday, tomorrow, next week"
        onChange={(event) => {
          const value = event.target.value;
          onChange({
            ...draft,
            dueDateText: value.trim().length === 0 ? null : value,
          });
        }}
        helperText="Relative wording from the transcript is preserved."
      />

      <TextField
        select
        label="Priority"
        fullWidth
        value={draft.priority ?? ''}
        onChange={(event) => {
          const value = event.target.value;
          onChange({
            ...draft,
            priority:
              value === '' ? null : (value as TicketPriority),
          });
        }}
      >
        {PRIORITY_OPTIONS.map((option) => (
          <MenuItem key={option.label} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </TextField>

      <Paper
        variant="outlined"
        sx={{
          p: 2,
          bgcolor: 'action.hover',
        }}
      >
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Evidence (read-only)
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Exact quote from the transcript that supports this ticket draft.
        </Typography>
        <Typography
          variant="body1"
          sx={{
            fontStyle: draft.evidenceQuote ? 'italic' : 'normal',
            whiteSpace: 'pre-wrap',
          }}
        >
          {draft.evidenceQuote || 'No supporting quote was returned.'}
        </Typography>
      </Paper>

      <AnalysisUsageStats usage={usage} cost={cost} />
    </Box>
  );
};
