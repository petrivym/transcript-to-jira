import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  TextField,
  Typography,
} from '@eleks-ui/components';
import type { ReviewableOpenQuestion } from '../../types/meetingDraft';
import { EvidenceBlock } from './EvidenceBlock';
import {
  type ActionLinkOption,
  RelatedActionSelect,
} from './RelatedActionSelect';

interface EditableOpenQuestionCardProps {
  question: ReviewableOpenQuestion;
  /** 1-based position shown as "#n" in the card header. */
  number?: number;
  onChange: (question: ReviewableOpenQuestion) => void;
  onReject?: () => void;
  onRestore?: () => void;
  actionLinkOptions?: ActionLinkOption[];
  onLinkToAction?: (actionId: string) => void;
}

export const EditableOpenQuestionCard = ({
  question,
  number,
  onChange,
  onReject,
  onRestore,
  actionLinkOptions,
  onLinkToAction,
}: EditableOpenQuestionCardProps) => {
  const isRejected = question.reviewStatus === 'rejected';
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
                aria-label={`Open question ${number}`}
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
                ariaLabel={`Link open question ${question.question || question.id} to action`}
              />
            ) : null}
          </Box>
          {isRejected && onRestore ? (
            <Button
              size="small"
              variant="outlined"
              onClick={onRestore}
              aria-label={`Restore open question ${question.question || question.id}`}
            >
              Restore
            </Button>
          ) : onReject ? (
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={onReject}
              aria-label={`Reject open question ${question.question || question.id}`}
            >
              Reject
            </Button>
          ) : null}
        </Box>

        <TextField
          label="Question"
          fullWidth
          multiline
          minRows={2}
          value={question.question}
          disabled={readOnly}
          onChange={(event) =>
            onChange({ ...question, question: event.target.value })
          }
        />
        <TextField
          label="Context"
          fullWidth
          multiline
          minRows={2}
          value={question.context ?? ''}
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...question,
              context: value.trim().length === 0 ? null : value,
            });
          }}
        />
        {!canLinkToAction && (
          <TextField
            label="Related action"
            fullWidth
            value={question.relatedActionSummary ?? ''}
            disabled={readOnly}
            onChange={(event) => {
              const value = event.target.value;
              onChange({
                ...question,
                relatedActionSummary: value.trim().length === 0 ? null : value,
              });
            }}
          />
        )}
        <TextField
          label="Owner"
          fullWidth
          value={question.ownerName ?? ''}
          placeholder="Unassigned"
          disabled={readOnly}
          onChange={(event) => {
            const value = event.target.value;
            onChange({
              ...question,
              ownerName: value.trim().length === 0 ? null : value,
            });
          }}
        />
        <EvidenceBlock quote={question.evidence.quote} />
      </CardContent>
    </Card>
  );
};
