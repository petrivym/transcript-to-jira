import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  TextField,
  Typography,
} from '@eleks-ui/components';
import type { ReviewableRisk } from '../../types/meetingDraft';
import { EvidenceBlock } from './EvidenceBlock';

interface EditableRiskCardProps {
  risk: ReviewableRisk;
  /** 1-based position shown as "#n" in the card header. */
  number?: number;
  onChange: (risk: ReviewableRisk) => void;
  onReject?: () => void;
  onRestore?: () => void;
}

export const EditableRiskCard = ({
  risk,
  number,
  onChange,
  onReject,
  onRestore,
}: EditableRiskCardProps) => {
  const isRejected = risk.reviewStatus === 'rejected';
  const readOnly = isRejected;

  return (
    <Card
      variant="outlined"
      sx={isRejected ? { opacity: 0.65, bgcolor: 'action.hover' } : undefined}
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {typeof number === 'number' && (
              <Typography
                variant="subtitle2"
                component="span"
                aria-label={`Risk ${number}`}
              >
                #{number}
              </Typography>
            )}
            {isRejected && (
              <Chip label="Rejected" size="small" variant="outlined" />
            )}
          </Box>
          {isRejected && onRestore ? (
            <Button
              size="small"
              variant="outlined"
              onClick={onRestore}
              aria-label={`Restore risk ${risk.description || risk.id}`}
            >
              Restore
            </Button>
          ) : onReject ? (
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={onReject}
              aria-label={`Reject risk ${risk.description || risk.id}`}
            >
              Reject
            </Button>
          ) : null}
        </Box>

        <TextField
          label="Description"
          fullWidth
          multiline
          minRows={2}
          value={risk.description}
          disabled={readOnly}
          onChange={(event) =>
            onChange({ ...risk, description: event.target.value })
          }
        />
        <TextField
          label="Impact"
          fullWidth
          multiline
          minRows={2}
          value={risk.impact ?? ''}
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...risk,
              impact: value.trim().length === 0 ? null : value,
            });
          }}
        />
        <TextField
          label="Mitigation"
          fullWidth
          multiline
          minRows={2}
          value={risk.mitigation ?? ''}
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...risk,
              mitigation: value.trim().length === 0 ? null : value,
            });
          }}
        />
        <TextField
          label="Owner"
          fullWidth
          value={risk.ownerName ?? ''}
          placeholder="Unassigned"
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...risk,
              ownerName: value.trim().length === 0 ? null : value,
            });
          }}
        />
        <EvidenceBlock quote={risk.evidence.quote} />
      </CardContent>
    </Card>
  );
};
