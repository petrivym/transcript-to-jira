import AddIcon from '@mui/icons-material/Add'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import { useId, useRef, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormHelperText,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@eleks-ui/components'
import {
  MAX_ACCEPTANCE_CRITERIA,
  MAX_ACCEPTANCE_CRITERION_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_SUMMARY_LENGTH,
} from '../../../shared/ticket.schema.ts'
import {
  TICKET_PRIORITIES,
  TICKET_TYPES,
  type DraftTicket,
  type JiraBoardMember,
  type TicketPriority,
  type TicketType,
} from '../../../shared/ticket.types.ts'
import {
  EMPTY_TICKET_EDIT_ERRORS,
  isTicketDraftDirty,
  isTicketPriority,
  validateTicketEdit,
  type TicketEditDraft,
} from '../utils/validateTicketEdit.ts'
import { SourceTranscriptQuote } from './SourceTranscriptQuote'

interface CriterionDraft {
  readonly key: string
  readonly value: string
}

function createCriterionDrafts(values: readonly string[]): readonly CriterionDraft[] {
  return values.map((value, index) => ({
    key: `criterion-${index + 1}`,
    value,
  }))
}

export interface EditTicketDialogProps {
  readonly open: boolean
  readonly ticket: DraftTicket
  readonly issueTypes?: readonly string[]
  readonly members?: readonly JiraBoardMember[]
  readonly onClose: () => void
  readonly onSave: (ticket: DraftTicket) => void
}

export function EditTicketDialog({
  open,
  ticket,
  issueTypes = TICKET_TYPES,
  members = [],
  onClose,
  onSave,
}: EditTicketDialogProps) {
  const titleId = useId()
  const formId = useId()
  const descriptionId = useId()
  const nextCriterionIndex = useRef(ticket.acceptanceCriteria.length)
  const [summary, setSummary] = useState(ticket.summary)
  const [description, setDescription] = useState(ticket.description)
  const [issueType, setIssueType] = useState<TicketType>(ticket.issueType)
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority)
  const [assigneeAccountId, setAssigneeAccountId] = useState(ticket.assignee?.accountId ?? '')
  const [criteria, setCriteria] = useState<readonly CriterionDraft[]>(() =>
    createCriterionDrafts(ticket.acceptanceCriteria),
  )
  const [attemptedSave, setAttemptedSave] = useState(false)
  const [discardRequested, setDiscardRequested] = useState(false)

  const draft: TicketEditDraft = {
    summary,
    description,
    acceptanceCriteria: criteria.map((row) => row.value),
    issueType,
    priority,
    sourceQuote: ticket.sourceQuote,
    assigneeName: ticket.assigneeName ?? null,
    assignee:
      members.find((member) => member.accountId === assigneeAccountId) ??
      (assigneeAccountId ? ticket.assignee : null),
  }
  const validation = attemptedSave ? validateTicketEdit(ticket.id, draft) : null
  const errors = validation?.ok === false ? validation.errors : EMPTY_TICKET_EDIT_ERRORS
  const showDiscardPrompt = discardRequested && isTicketDraftDirty(ticket, draft)

  const requestClose = () => {
    if (isTicketDraftDirty(ticket, draft)) {
      setDiscardRequested(true)
      return
    }
    onClose()
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = validateTicketEdit(ticket.id, draft)
    if (!result.ok) {
      setAttemptedSave(true)
      return
    }
    onSave(result.ticket)
  }

  const addCriterion = () => {
    if (criteria.length >= MAX_ACCEPTANCE_CRITERIA) {
      return
    }
    nextCriterionIndex.current += 1
    const key = `criterion-${nextCriterionIndex.current}`
    setCriteria((current) => [...current, { key, value: '' }])
  }

  const updateCriterion = (key: string, value: string) => {
    setCriteria((current) => current.map((row) => (row.key === key ? { ...row, value } : row)))
  }

  const removeCriterion = (key: string) => {
    setCriteria((current) => current.filter((row) => row.key !== key))
  }

  return (
    <Dialog
      open={open}
      onClose={requestClose}
      fullWidth
      maxWidth="md"
      scroll="paper"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <DialogTitle id={titleId}>Edit ticket</DialogTitle>

      {validation?.ok === false && (
        <Box sx={{ px: 3, pb: 1 }}>
          <Alert severity="error" title="This ticket still needs a few fixes">
            Correct the highlighted fields before saving.
          </Alert>
        </Box>
      )}

      {showDiscardPrompt && (
        <Box sx={{ px: 3, pb: 1 }}>
          <Alert severity="warning" title="Discard unsaved changes?">
            Your edits to this ticket will be lost.
          </Alert>
        </Box>
      )}

      <DialogContent dividers>
        <DialogContentText id={descriptionId} sx={{ mb: 2 }}>
          Update this ticket before it is created in Jira. The saved version replaces the
          generated draft.
        </DialogContentText>

        <form id={formId} noValidate onSubmit={handleSubmit}>
          <Stack spacing={2}>
            <TextField
              label="Summary"
              required
              fullWidth
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              error={Boolean(errors.summary)}
              helperText={errors.summary ?? `${summary.length}/${MAX_SUMMARY_LENGTH} characters`}
              slotProps={{ htmlInput: { maxLength: MAX_SUMMARY_LENGTH } }}
            />

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              useFlexGap
              sx={{ alignItems: { xs: 'stretch', sm: 'flex-start' } }}
            >
              <TextField
                select
                required
                fullWidth
                label="Issue type"
                sx={{ flex: { sm: 1 }, minWidth: 0 }}
                value={issueType}
                onChange={(event) => {
                  const nextValue = event.target.value
                  if (issueTypes.some((type) => type === nextValue)) {
                    setIssueType(nextValue)
                  }
                }}
                error={Boolean(errors.issueType)}
                helperText={errors.issueType ?? 'Only types that exist on the Jira board'}
              >
                {issueTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                required
                fullWidth
                label="Priority"
                sx={{ flex: { sm: 1 }, minWidth: 0 }}
                value={priority}
                onChange={(event) => {
                  const nextValue = event.target.value
                  if (isTicketPriority(nextValue)) {
                    setPriority(nextValue)
                  }
                }}
                error={Boolean(errors.priority)}
                helperText={errors.priority ?? 'Urgency used when the Jira issue is created'}
              >
                {TICKET_PRIORITIES.map((level) => (
                  <MenuItem key={level} value={level}>
                    {level}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>

            <TextField
              select
              fullWidth
              label="Assignee"
              value={assigneeAccountId}
              onChange={(event) => setAssigneeAccountId(event.target.value)}
              helperText="Assigned when the transcript names a board member. Leave unassigned otherwise."
            >
              <MenuItem value="">Unassigned</MenuItem>
              {members.map((member) => (
                <MenuItem key={member.accountId} value={member.accountId}>
                  {member.displayName}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Description"
              required
              fullWidth
              multiline
              minRows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              error={Boolean(errors.description)}
              helperText={
                errors.description ?? `${description.length}/${MAX_DESCRIPTION_LENGTH} characters`
              }
              slotProps={{ htmlInput: { maxLength: MAX_DESCRIPTION_LENGTH } }}
            />

            <Stack spacing={1.5}>
              <Typography variant="subtitle2" component="h3">
                Acceptance criteria
              </Typography>

              {criteria.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No acceptance criteria yet. Add one when this ticket needs a checkable outcome.
                </Typography>
              ) : (
                criteria.map((row, index) => {
                  const criterionError = errors.criteria[index]
                  return (
                    <Stack
                      key={row.key}
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: 'flex-start' }}
                    >
                      <TextField
                        label={`Acceptance criterion ${index + 1}`}
                        fullWidth
                        value={row.value}
                        onChange={(event) => updateCriterion(row.key, event.target.value)}
                        error={Boolean(criterionError)}
                        helperText={
                          criterionError ??
                          `${row.value.length}/${MAX_ACCEPTANCE_CRITERION_LENGTH} characters`
                        }
                        slotProps={{ htmlInput: { maxLength: MAX_ACCEPTANCE_CRITERION_LENGTH } }}
                      />
                      <Tooltip title={`Remove acceptance criterion ${index + 1}`}>
                        <IconButton
                          type="button"
                          aria-label={`Remove acceptance criterion ${index + 1}`}
                          onClick={() => removeCriterion(row.key)}
                          sx={{ mt: 1 }}
                        >
                          <DeleteOutlineIcon />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  )
                })
              )}

              <Button
                type="button"
                variant="text"
                size="small"
                startIcon={<AddIcon />}
                disabled={criteria.length >= MAX_ACCEPTANCE_CRITERIA}
                onClick={addCriterion}
                sx={{ alignSelf: 'flex-start' }}
              >
                Add criterion
              </Button>

              {errors.acceptanceCriteria ? (
                <FormHelperText error>{errors.acceptanceCriteria}</FormHelperText>
              ) : (
                <FormHelperText>
                  {criteria.length}/{MAX_ACCEPTANCE_CRITERIA} criteria. Leave this empty when the
                  transcript does not state a checkable outcome.
                </FormHelperText>
              )}
            </Stack>

            <SourceTranscriptQuote quote={ticket.sourceQuote} />
          </Stack>
        </form>
      </DialogContent>

      <DialogActions>
        {showDiscardPrompt ? (
          <>
            <Button variant="outlined" onClick={() => setDiscardRequested(false)}>
              Keep editing
            </Button>
            <Button variant="contained" color="error" onClick={onClose}>
              Discard changes
            </Button>
          </>
        ) : (
          <>
            <Button variant="outlined" onClick={requestClose}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="contained">
              Save changes
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  )
}
