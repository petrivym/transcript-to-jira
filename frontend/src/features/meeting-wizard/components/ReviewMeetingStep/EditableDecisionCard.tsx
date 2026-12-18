import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  TextField,
  Typography,
} from '@eleks-ui/components';
import type { ReviewableDecision } from '../../types/meetingDraft';
import { EvidenceBlock } from './EvidenceBlock';
import {
  type ActionLinkOption,
  RelatedActionSelect,
} from './RelatedActionSelect';

interface EditableDecisionCardProps {
  decision: ReviewableDecision;
  /** 1-based position shown as "#n" in the card header. */
  number?: number;
  onChange: (decision: ReviewableDecision) => void;
  onReject?: () => void;
  onRestore?: () => void;
  actionLinkOptions?: ActionLinkOption[];
  onLinkToAction?: (actionId: string) => void;
}

export const EditableDecisionCard = ({
  decision,
  number,
  onChange,
  onReject,
  onRestore,
  actionLinkOptions,
  onLinkToAction,
}: EditableDecisionCardProps) => {
  const isRejected = decision.reviewStatus === 'rejected';
  const readOnly = isRejected;
  const canLinkToAction =
    !readOnly &&
    Boolean(actionLinkOptions?.length) &&
    typeof onLinkToAction === 'function';

  return (
    <Card
      variant="outlined"
      sx={isRejected ? { opacity: 0.65, bgcolor: 'action.hover' } : undefined}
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
            {typeof number === 'number' && (
              <Typography
                variant="subtitle2"
                component="span"
                aria-label={`Decision ${number}`}
              >
                #{number}
              </Typography>
            )}
            {isRejected ? (
              <Chip label="Rejected" size="small" variant="outlined" />
            ) : null}
            {canLinkToAction && actionLinkOptions && onLinkToAction ? (
              <RelatedActionSelect
                compact
                options={actionLinkOptions}
                onSelect={onLinkToAction}
                ariaLabel={`Link decision ${decision.summary || decision.id} to action`}
              />
            ) : null}
          </Box>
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
