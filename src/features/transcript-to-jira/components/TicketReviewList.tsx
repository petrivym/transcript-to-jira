import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import EditNoteIcon from '@mui/icons-material/EditNote'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import { useState } from 'react'
import {
  Alert,
  Button,
  Card,
  CardContent,
  Heading,
  NoResultState,
  Skeleton,
  Stack,
  Typography,
} from '@eleks-ui/components'
import type { DraftTicket, JiraBoardMetadata } from '../../../shared/ticket.types'
import { FALLBACK_BOARD_METADATA } from '../../../shared/ticket.types'
import { useTicketReviewDecisions } from '../hooks/useTicketReviewDecisions'
import { EditTicketDialog } from './EditTicketDialog'
import { StickyActionBar } from './StickyActionBar'
import { TicketReviewCard } from './TicketReviewCard'

export interface TicketReviewSkeletonProps {
  readonly label: string
}

export function TicketReviewSkeleton({ label }: TicketReviewSkeletonProps) {
  return (
    <Card variant="outlined" aria-busy="true" aria-label={label}>
      <CardContent>
        <Stack spacing={2.5}>
          <Typography variant="subtitle1" color="text.secondary">
            {label}
          </Typography>
          <Skeleton variant="rounded" height={116} />
          <Skeleton variant="rounded" height={116} />
          <Skeleton variant="rounded" height={116} />
        </Stack>
      </CardContent>
    </Card>
  )
}

function approveButtonLabel(
  isCreating: boolean,
  pendingCount: number,
  hasCreatedTickets: boolean,
): string {
  if (isCreating) {
    return 'Creating tickets in Jira...'
  }
  if (pendingCount === 0) {
    return hasCreatedTickets ? 'Create restored tickets in Jira' : 'Approve & Create in Jira'
  }
  if (hasCreatedTickets) {
    return `Create ${pendingCount} restored ticket(s) in Jira`
  }
  return `Approve & Create ${pendingCount} Ticket(s) in Jira`
}

interface TicketEditorSession {
  readonly open: boolean
  readonly sessionId: number
  readonly ticket: DraftTicket
}

export interface TicketReviewListProps {
  readonly tickets: readonly DraftTicket[]
  readonly sourceFileName?: string
  readonly extractedCharacters?: number
  readonly isCreating: boolean
  readonly readOnly?: boolean
  readonly errorMessage?: string
  readonly rejectedTicketIds?: ReadonlySet<string>
  readonly createdDraftIds?: ReadonlySet<string>
  readonly createdTicketKeys?: ReadonlyMap<string, string>
  readonly board?: JiraBoardMetadata
  readonly onRejectTicket?: (ticketId: string) => void
  readonly onRestoreTicket?: (ticketId: string) => void
  readonly onApproveAll: (tickets: readonly DraftTicket[]) => void
  readonly onRejectAndEdit: () => void
  readonly onDiscardAll: () => void
  readonly onUpdateTicket: (ticket: DraftTicket) => void
}

export function TicketReviewList({
  tickets,
  sourceFileName,
  extractedCharacters,
  isCreating,
  readOnly = false,
  errorMessage,
  rejectedTicketIds,
  createdDraftIds,
  createdTicketKeys,
  board = FALLBACK_BOARD_METADATA,
  onRejectTicket,
  onRestoreTicket,
  onApproveAll,
  onRejectAndEdit,
  onDiscardAll,
  onUpdateTicket,
}: TicketReviewListProps) {
  const [editor, setEditor] = useState<TicketEditorSession | null>(null)
  const decisions = useTicketReviewDecisions(tickets)
  const decisionsAreControlled =
    rejectedTicketIds !== undefined &&
    onRejectTicket !== undefined &&
    onRestoreTicket !== undefined
  const isRejected = decisionsAreControlled
    ? (ticketId: string) => rejectedTicketIds.has(ticketId)
    : decisions.isRejected
  const isAlreadyCreated = (ticketId: string) => createdDraftIds?.has(ticketId) ?? false
  const isRejectedTicket = (ticketId: string) =>
    !isAlreadyCreated(ticketId) && isRejected(ticketId)
  const rejectTicket = decisionsAreControlled ? onRejectTicket : decisions.rejectTicket
  const restoreTicket = decisionsAreControlled ? onRestoreTicket : decisions.restoreTicket
  const includedTickets = (
    decisionsAreControlled
      ? tickets.filter((ticket) => !rejectedTicketIds.has(ticket.id))
      : decisions.includedTickets
  ).filter((ticket) => !isAlreadyCreated(ticket.id))
  const pendingTickets = includedTickets
  const createdCount = tickets.filter((ticket) => isAlreadyCreated(ticket.id)).length
  const rejectedCount = tickets.filter((ticket) => isRejectedTicket(ticket.id)).length
  const hasCreatedTickets = createdCount > 0
  const allTicketsRejected = !readOnly && rejectedCount > 0 && pendingTickets.length === 0

  const openEditor = (ticket: DraftTicket) => {
    if (readOnly || isAlreadyCreated(ticket.id) || isCreating || isRejectedTicket(ticket.id)) {
      return
    }
    setEditor((current) => ({
      open: true,
      sessionId: (current?.sessionId ?? 0) + 1,
      ticket,
    }))
  }

  const closeEditor = () => {
    setEditor((current) => (current ? { ...current, open: false } : current))
  }

  const saveEditor = (ticket: DraftTicket) => {
    onUpdateTicket(ticket)
    closeEditor()
  }
  const subtitleParts: string[] = [
    `${tickets.length} ticket(s) extracted by Transcript Parser Claude Agent`,
  ]
  if (createdCount > 0) {
    subtitleParts.push(`${createdCount} already in Jira`)
  }
  if (rejectedCount > 0) {
    subtitleParts.push(`${rejectedCount} rejected`)
    subtitleParts.push(`${pendingTickets.length} ready to create`)
  }
  if (sourceFileName) {
    subtitleParts.push(`Source file: ${sourceFileName}`)
  }
  if (extractedCharacters !== undefined) {
    subtitleParts.push(`${extractedCharacters} chars analyzed`)
  }

  return (
    <Stack spacing={3}>
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2.5}>
            <Heading
              variant="section"
              title="2. Review Parsed Tickets"
              subtitle={subtitleParts.join(' • ')}
              divider
            />

            {errorMessage && (
              <Alert severity="error" title="Jira ticket creation failed">
                {errorMessage}
              </Alert>
            )}

            {tickets.length === 0 ? (
              <Stack
                spacing={2}
                 sx={{
                  py: 4,
                  alignItems: 'center',
                  textAlign: 'center',
                }}
              >
                <NoResultState description="No actionable engineering tasks, bugs, or user stories were found in this transcript." />
                {!readOnly && (
                <Stack direction="row" spacing={2} useFlexGap>
                  <Button
                    variant="outlined"
                    startIcon={<EditNoteIcon />}
                    onClick={onRejectAndEdit}
                  >
                    Reject & Edit Transcript
                  </Button>
                  <Button
                    variant="text"
                    color="error"
                    startIcon={<RestartAltIcon />}
                    onClick={onDiscardAll}
                  >
                    Discard & Start Fresh
                  </Button>
                </Stack>
                )}
              </Stack>
            ) : (
              <Stack spacing={2}>
                {tickets.map((ticket, index) => (
                  <TicketReviewCard
                    key={ticket.id}
                    ticket={ticket}
                    index={index}
                    isRejected={isRejectedTicket(ticket.id)}
                    isCreating={isCreating}
                    readOnly={readOnly}
                    alreadyCreated={isAlreadyCreated(ticket.id)}
                    jiraKey={createdTicketKeys?.get(ticket.id)}
                    onEdit={openEditor}
                    onReject={rejectTicket}
                    onRestore={restoreTicket}
                  />
                ))}
              </Stack>
            )}

            {allTicketsRejected && (
              <Alert
                severity="info"
                title={hasCreatedTickets ? 'Rejected tickets were not created' : 'All tickets rejected'}
              >
                {hasCreatedTickets
                  ? 'Restore a rejected ticket to create it in Jira. Tickets already in Jira stay as they are.'
                  : 'Restore at least one ticket to create it in Jira, or discard this review.'}
              </Alert>
            )}

            {!readOnly && tickets.length > 0 && (
              <StickyActionBar>
                <Stack
                  spacing={2}
                  useFlexGap
                  sx={(theme) => ({
                    flexDirection: 'column-reverse',
                    [theme.breakpoints.up('sm')]: {
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    },
                  })}
                >
                  <Button
                    variant="text"
                    color="error"
                    startIcon={<RestartAltIcon />}
                    disabled={isCreating}
                    onClick={onDiscardAll}
                  >
                    Discard & Start Fresh
                  </Button>

                  <Stack
                    spacing={2}
                    useFlexGap
                    sx={(theme) => ({
                      flexDirection: 'column-reverse',
                      [theme.breakpoints.up('sm')]: {
                        flexDirection: 'row',
                      },
                    })}
                  >
                    <Button
                      variant="outlined"
                      color="error"
                      startIcon={<EditNoteIcon />}
                      disabled={isCreating}
                      onClick={onRejectAndEdit}
                    >
                      Reject & Edit Transcript
                    </Button>
                    <Button
                      variant="contained"
                      startIcon={<CheckCircleOutlineIcon />}
                      disabled={isCreating || pendingTickets.length === 0}
                      onClick={() => onApproveAll(pendingTickets)}
                    >
                      {approveButtonLabel(isCreating, pendingTickets.length, hasCreatedTickets)}
                    </Button>
                  </Stack>
                </Stack>
              </StickyActionBar>
            )}
          </Stack>
        </CardContent>
      </Card>

      {editor && (
        <EditTicketDialog
          key={editor.sessionId}
          open={editor.open}
          ticket={editor.ticket}
          issueTypes={board.issueTypes}
          members={board.members}
          onClose={closeEditor}
          onSave={saveEditor}
        />
      )}
    </Stack>
  )
}
