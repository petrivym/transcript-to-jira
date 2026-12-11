import {
  Box,
  Card,
  CardContent,
  Chip,
  MenuItem,
  TextField,
  Typography,
} from '@eleks-ui/components';
import { PRIORITY_OPTIONS } from '../../constants/ticket';
import type {
  EditableActionDraft,
  TicketPriority,
} from '../../types/meetingDraft';
import { EvidenceBlock } from './EvidenceBlock';

interface ActionItemCardProps {
  action: EditableActionDraft;
  showFieldErrors: boolean;
  summaryError?: string;
  descriptionError?: string;
  onChange: (action: EditableActionDraft) => void;
}

export const ActionItemCard = ({
  action,
  showFieldErrors,
  summaryError,
  descriptionError,
  onChange,
}: ActionItemCardProps) => {
  const statusLabel =
    action.status === 'confirmed' ? 'Confirmed' : 'Candidate';
  const statusColor =
    action.status === 'confirmed' ? 'success' : 'warning';

  return (
    <Card variant="outlined">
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
          <Chip label={statusLabel} color={statusColor} size="small" />
          {action.missingInformation.length > 0 && (
            <Typography variant="caption" color="warning.main">
              Missing: {action.missingInformation.join(', ')}
            </Typography>
          )}
        </Box>

        <TextField
          label="Summary"
          required
          fullWidth
          value={action.summary}
          onChange={(event) =>
            onChange({
              ...action,
              summary: event.target.value,
            })
          }
          error={showFieldErrors && Boolean(summaryError)}
          helperText={showFieldErrors ? summaryError : undefined}
        />

        <TextField
          label="Description"
          required
          fullWidth
          multiline
          minRows={3}
          value={action.description}
          onChange={(event) =>
            onChange({
              ...action,
              description: event.target.value,
            })
          }
          error={showFieldErrors && Boolean(descriptionError)}
          helperText={showFieldErrors ? descriptionError : undefined}
        />

        <TextField
          label="Owner"
          fullWidth
          value={action.ownerName ?? ''}
          placeholder="Unassigned"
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
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...action,
              dueDateText: value.trim().length === 0 ? null : value,
            });
          }}
          helperText="Relative wording from the transcript is preserved."
        />

        <TextField
          select
          label="Priority"
          fullWidth
          value={action.priority ?? ''}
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

        <EvidenceBlock quote={action.evidenceQuote} />
      </CardContent>
    </Card>
  );
};
