import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControlLabel,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from '@eleks-ui/components';
import { PRIORITY_OPTIONS } from '../../constants/ticket';
import {
  formatActionStatusLabel,
  getActionStatusHelpText,
} from '../../helpers/formatActionStatus';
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
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  onChange: (action: EditableActionDraft) => void;
  onReject?: () => void;
  onRestore?: () => void;
}

export const ActionItemCard = ({
  action,
  showFieldErrors,
  summaryError,
  descriptionError,
  selected = false,
  onSelectedChange,
  onChange,
  onReject,
  onRestore,
}: ActionItemCardProps) => {
  const isRejected = action.reviewStatus === 'rejected';
  const statusLabel = formatActionStatusLabel(action.status);
  const statusHelp = getActionStatusHelpText(action.status);
  const statusColor = action.status === 'confirmed' ? 'success' : 'warning';
  const readOnly = isRejected;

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
            {!isRejected && onSelectedChange && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={selected}
                    onChange={(_event, checked) => onSelectedChange(checked)}
                    inputProps={{
                      'aria-label': `Select action ${action.summary || action.id}`,
                    }}
                  />
                }
                label="Select"
              />
            )}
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
          error={!readOnly && showFieldErrors && Boolean(summaryError)}
          helperText={
            !readOnly && showFieldErrors ? summaryError : undefined
          }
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
          error={!readOnly && showFieldErrors && Boolean(descriptionError)}
          helperText={
            !readOnly && showFieldErrors ? descriptionError : undefined
          }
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

        <EvidenceBlock quote={action.evidenceQuote} />
      </CardContent>
    </Card>
  );
};
