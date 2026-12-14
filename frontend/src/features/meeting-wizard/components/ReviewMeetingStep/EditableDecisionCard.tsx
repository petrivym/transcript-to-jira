import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  TextField,
} from '@eleks-ui/components';
import type { ReviewableDecision } from '../../types/meetingDraft';
import { EvidenceBlock } from './EvidenceBlock';

interface EditableDecisionCardProps {
  decision: ReviewableDecision;
  onChange: (decision: ReviewableDecision) => void;
  onReject?: () => void;
  onRestore?: () => void;
}

export const EditableDecisionCard = ({
  decision,
  onChange,
  onReject,
  onRestore,
}: EditableDecisionCardProps) => {
  const isRejected = decision.reviewStatus === 'rejected';
  const readOnly = isRejected;

  return (
    <Card
      variant="outlined"
      sx={
        isRejected
          ? { opacity: 0.65, bgcolor: 'action.hover' }
          : undefined
      }
    >
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 1,
            flexWrap: 'wrap',
          }}
        >
          {isRejected ? (
            <Chip label="Rejected" size="small" variant="outlined" />
          ) : (
            <span />
          )}
          {isRejected && onRestore ? (
            <Button
              size="small"
              variant="outlined"
              onClick={onRestore}
              aria-label={`Restore decision ${decision.summary || decision.id}`}
            >
              Restore
            </Button>
          ) : onReject ? (
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={onReject}
              aria-label={`Reject decision ${decision.summary || decision.id}`}
            >
              Reject
            </Button>
          ) : null}
        </Box>

        <TextField
          label="Summary"
          fullWidth
          value={decision.summary}
          disabled={readOnly}
          onChange={(event) =>
            onChange({ ...decision, summary: event.target.value })
          }
        />
        <TextField
          label="Description"
          fullWidth
          multiline
          minRows={2}
          value={decision.description}
          disabled={readOnly}
          onChange={(event) =>
            onChange({ ...decision, description: event.target.value })
          }
        />
        <TextField
          label="Context"
          fullWidth
          multiline
          minRows={2}
          value={decision.context ?? ''}
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...decision,
              context: value.trim().length === 0 ? null : value,
            });
          }}
        />
        <EvidenceBlock quote={decision.evidence.quote} />
      </CardContent>
    </Card>
  );
};
