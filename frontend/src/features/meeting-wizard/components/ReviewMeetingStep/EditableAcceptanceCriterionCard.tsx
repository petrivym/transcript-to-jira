import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  TextField,
} from '@eleks-ui/components';
import type { ReviewableAcceptanceCriterion } from '../../types/meetingDraft';
import { EvidenceBlock } from './EvidenceBlock';

interface EditableAcceptanceCriterionCardProps {
  criterion: ReviewableAcceptanceCriterion;
  onChange: (criterion: ReviewableAcceptanceCriterion) => void;
  onReject?: () => void;
  onRestore?: () => void;
}

export const EditableAcceptanceCriterionCard = ({
  criterion,
  onChange,
  onReject,
  onRestore,
}: EditableAcceptanceCriterionCardProps) => {
  const isRejected = criterion.reviewStatus === 'rejected';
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
            alignItems: 'flex-start',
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
              flex: 1,
              minWidth: 0,
            }}
          >
            {isRejected ? (
              <Chip label="Rejected" size="small" variant="outlined" />
            ) : null}
          </Box>
          {isRejected && onRestore ? (
            <Button
              size="small"
              variant="outlined"
              onClick={onRestore}
              aria-label={`Restore acceptance criterion ${criterion.description || criterion.id}`}
            >
              Restore
            </Button>
          ) : onReject ? (
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={onReject}
              aria-label={`Delete acceptance criterion ${criterion.description || criterion.id}`}
            >
              Delete
            </Button>
          ) : null}
        </Box>

        <TextField
          label="Description"
          fullWidth
          multiline
          minRows={2}
          value={criterion.description}
          disabled={readOnly}
          onChange={(event) =>
            onChange({ ...criterion, description: event.target.value })
          }
        />
        <EvidenceBlock quote={criterion.evidence.quote} />
      </CardContent>
    </Card>
  );
};
