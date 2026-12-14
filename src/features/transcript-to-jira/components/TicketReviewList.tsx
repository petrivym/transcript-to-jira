import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import EditNoteIcon from '@mui/icons-material/EditNote'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import { useState } from 'react'
import {
  Alert,
  Button,
  Card,
  CardContent,
  Divider,
  Heading,
  NoResultState,
  Skeleton,
  Stack,
  Typography,
} from '@eleks-ui/components'
import type { DraftTicket } from '../../../shared/ticket.types'
import { useTicketReviewDecisions } from '../hooks/useTicketReviewDecisions'
import { EditTicketDialog } from './EditTicketDialog'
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

function approveButtonLabel(isCreating: boolean, includedCount: number): string {
  if (isCreating) {
    return 'Creating tickets in Jira...'
  }
  if (includedCount === 0) {
    return 'Approve & Create in Jira'
  }
  return `Approve & Create ${includedCount} Ticket(s) in Jira`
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
  readonly errorMessage?: string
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
  errorMessage,
  onApproveAll,
  onRejectAndEdit,
  onDiscardAll,
  onUpdateTicket,
}: TicketReviewListProps) {
  const [editor, setEditor] = useState<TicketEditorSession | null>(null)
  const { isRejected, rejectTicket, restoreTicket, includedTickets, rejectedCount } =
    useTicketReviewDecisions(tickets)
  const allTicketsRejected = tickets.length > 0 && includedTickets.length === 0

  const openEditor = (ticket: DraftTicket) => {
    if (isCreating || isRejected(ticket.id)) {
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
  if (rejectedCount > 0) {
    subtitleParts.push(`${rejectedCount} rejected`)
    subtitleParts.push(`${includedTickets.length} ready to create`)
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
              </Stack>
            ) : (
              <Stack spacing={2}>
                {tickets.map((ticket, index) => (
                  <TicketReviewCard
                    key={ticket.id}
                    ticket={ticket}
                    index={index}
                    isRejected={isRejected(ticket.id)}
                    isCreating={isCreating}
                    onEdit={openEditor}
                    onReject={rejectTicket}
                    onRestore={restoreTicket}
                  />
                ))}
              </Stack>
            )}

            {allTicketsRejected && (
              <Alert severity="info" title="All tickets rejected">
                Restore at least one ticket to create it in Jira, or discard this review.
              </Alert>
            )}

            {tickets.length > 0 && (
              <>
                <Divider />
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
                      disabled={isCreating || includedTickets.length === 0}
                      onClick={() => onApproveAll(includedTickets)}
                    >
                      {approveButtonLabel(isCreating, includedTickets.length)}
                    </Button>
                  </Stack>
                </Stack>
              </>
            )}
          </Stack>
        </CardContent>
      </Card>

      {editor && (
        <EditTicketDialog
          key={editor.sessionId}
          open={editor.open}
          ticket={editor.ticket}
          onClose={closeEditor}
          onSave={saveEditor}
        />
      )}
    </Stack>
  )
}
