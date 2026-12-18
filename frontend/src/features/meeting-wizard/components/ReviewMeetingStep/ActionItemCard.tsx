import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  MenuItem,
  TextField,
  Typography,
} from '@eleks-ui/components';
import type { ReactNode } from 'react';
import { PRIORITY_OPTIONS } from '../../constants/ticket';
import type { ActionHighlightTarget } from '../../helpers/parseValidationWarning';
import type {
  AssigneeCandidate,
  EditableActionDraft,
  ReviewableAcceptanceCriterion,
  TicketPriority,
} from '../../types/meetingDraft';
import { AssigneeSelect } from '../AssigneeSelect/AssigneeSelect';
import { DueDatePicker } from '../DueDatePicker/DueDatePicker';
import { IssueTypeBadge } from '../IssueTypeBadge/IssueTypeBadge';
import { AcceptanceCriteriaCard } from './AcceptanceCriteriaCard';
import { EvidenceBlock } from './EvidenceBlock';

interface ActionItemCardProps {
  action: EditableActionDraft;
  /** 1-based position shown as "#n" in the card header. */
  number?: number;
  /** Active Jira users offered in the Owner dropdown. */
  jiraUsers?: AssigneeCandidate[];
  jiraUsersLoading?: boolean;
  jiraUsersError?: string | null;
  summaryError?: string;
  descriptionError?: string;
  onChange: (action: EditableActionDraft) => void;
  onReject?: () => void;
  onRestore?: () => void;
  /** Nested related outcomes (rendered from canonical draft state). */
  relatedContext?: ReactNode;
  /** Parts of this card a validation warning flags (lit yellow, not an error). */
  warningTargets?: ReadonlySet<ActionHighlightTarget>;
  /** A flagged part was touched: the user has seen it, so it returns to normal. */
  onWarningDismiss?: (target: ActionHighlightTarget) => void;
}

const HIGHLIGHT_HELPER_TEXT =
  'Validation cleared this value. Set it again if it is correct.';

export const ActionItemCard = ({
  action,
  number,
  jiraUsers = [],
  jiraUsersLoading = false,
  jiraUsersError = null,
  summaryError,
  descriptionError,
  onChange,
  onReject,
  onRestore,
  relatedContext,
  warningTargets,
  onWarningDismiss,
}: ActionItemCardProps) => {
  const isRejected = action.reviewStatus === 'rejected';
  const isFlagged = (target: ActionHighlightTarget) =>
    !isRejected && Boolean(warningTargets?.has(target));
  const dismiss = (target: ActionHighlightTarget) => {
    if (warningTargets?.has(target)) {
      onWarningDismiss?.(target);
    }
  };
  /** Warning-colored (not error) ring for a flagged field until it is touched. */
  const getHighlightProps = (target: ActionHighlightTarget) =>
    isFlagged(target)
      ? {
          color: 'warning' as const,
          focused: true,
          onFocus: () => dismiss(target),
        }
      : {};
  const readOnly = isRejected;
  const updateAcceptanceCriteria = (
    acceptanceCriteria: ReviewableAcceptanceCriterion[],
  ) => {
    onChange({
      ...action,
      acceptanceCriteria,
    });
  };

  return (
    <Card
      id={`action-card-${action.id}`}
      variant="outlined"
      onFocusCapture={() => dismiss('card')}
      sx={{
        ...(isRejected ? { opacity: 0.65, bgcolor: 'action.hover' } : {}),
        ...(isFlagged('card')
          ? { borderColor: 'warning.main', boxShadow: 1 }
          : {}),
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
            {typeof number === 'number' && (
              <Typography
                variant="subtitle2"
                component="span"
                aria-label={`Action ${number}`}
              >
                #{number}
              </Typography>
            )}
            <IssueTypeBadge type={action.jiraIssueType} />
            {isRejected && (
              <Chip label="Rejected" size="small" variant="outlined" />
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

        <AssigneeSelect
          id={`action-${action.id}-ownerName`}
          value={action.assignee}
          users={jiraUsers}
          candidates={action.assigneeCandidates}
          disabled={readOnly || (jiraUsersLoading && jiraUsers.length === 0)}
          warning={isFlagged('ownerName') ? HIGHLIGHT_HELPER_TEXT : undefined}
          helperText={
            jiraUsersError
              ? `Jira users could not be loaded: ${jiraUsersError}`
              : !action.assignee && action.ownerName
                ? `Transcript owner "${action.ownerName}" is not assigned to a Jira user.`
                : undefined
          }
          ariaLabel={`Owner for ${action.summary || action.id}`}
          onFocus={() => dismiss('ownerName')}
          onChange={(assignee) =>
            // Any explicit choice (including Unassigned) confirms the owner.
            onChange({ ...action, assignee, assigneeCandidates: [] })
          }
        />

        <DueDatePicker
          id={`action-${action.id}-dueDateText`}
          value={action.dueDate}
          transcriptText={action.dueDateText}
          disabled={readOnly}
          warning={isFlagged('dueDateText') ? HIGHLIGHT_HELPER_TEXT : undefined}
          ariaLabel={`Due date for ${action.summary || action.id}`}
          onFocus={() => dismiss('dueDateText')}
          onChange={(dueDate) => onChange({ ...action, dueDate })}
        />

        <TextField
          select
          id={`action-${action.id}-priority`}
          label="Priority"
          fullWidth
          value={action.priority ?? ''}
          disabled={readOnly}
          {...getHighlightProps('priority')}
          helperText={isFlagged('priority') ? HIGHLIGHT_HELPER_TEXT : undefined}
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
          <AcceptanceCriteriaCard
            actionId={action.id}
            actionLabel={action.summary || action.id}
            criteria={action.acceptanceCriteria}
            disabled={readOnly}
            actionEvidenceQuote={action.evidenceQuote}
            highlighted={isFlagged('acceptanceCriteria')}
            onTouch={() => dismiss('acceptanceCriteria')}
            onChange={updateAcceptanceCriteria}
          />
        )}

        <EvidenceBlock quote={action.evidenceQuote} />

        {relatedContext}
      </CardContent>
    </Card>
  );
};
