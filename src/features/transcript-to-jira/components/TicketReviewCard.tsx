import BlockIcon from '@mui/icons-material/Block'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import UndoIcon from '@mui/icons-material/Undo'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@eleks-ui/components'
import type { DraftTicket, TicketPriority, TicketType } from '../../../shared/ticket.types'
import { SourceTranscriptQuote } from './SourceTranscriptQuote'

interface ChipBadgeConfig {
  readonly label: string
  readonly color: 'default' | 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error'
}

const PRIORITY_BADGE_MAP: Record<TicketPriority, ChipBadgeConfig> = {
  Highest: { label: 'Highest Priority', color: 'error' },
  High: { label: 'High Priority', color: 'warning' },
  Medium: { label: 'Medium Priority', color: 'info' },
  Low: { label: 'Low Priority', color: 'default' },
  Lowest: { label: 'Lowest Priority', color: 'default' },
}

const ISSUE_TYPE_BADGE_MAP: Record<string, ChipBadgeConfig> = {
  Story: { label: 'Story', color: 'primary' },
  Task: { label: 'Task', color: 'info' },
  Bug: { label: 'Bug', color: 'error' },
}

function issueTypeBadge(issueType: TicketType): ChipBadgeConfig {
  return ISSUE_TYPE_BADGE_MAP[issueType] ?? { label: issueType, color: 'default' }
}

export interface TicketReviewCardProps {
  readonly ticket: DraftTicket
  readonly index: number
  readonly isRejected: boolean
  readonly isCreating: boolean
  readonly readOnly?: boolean
  readonly alreadyCreated?: boolean
  readonly jiraKey?: string
  readonly onEdit: (ticket: DraftTicket) => void
  readonly onReject: (ticketId: string) => void
  readonly onRestore: (ticketId: string) => void
}

export function TicketReviewCard({
  ticket,
  index,
  isRejected,
  isCreating,
  readOnly = false,
  alreadyCreated = false,
  jiraKey,
  onEdit,
  onReject,
  onRestore,
}: TicketReviewCardProps) {
  const typeBadge = issueTypeBadge(ticket.issueType)
  const priorityBadge = PRIORITY_BADGE_MAP[ticket.priority]
  const assigneeLabel = ticket.assignee?.displayName
    ? `Assigned to ${ticket.assignee.displayName}`
    : 'Unassigned'

  return (
    <Card
      variant="outlined"
      data-testid={`draft-ticket-card-${ticket.id}`}
      data-rejected={isRejected ? 'true' : 'false'}
      sx={{
        opacity: isRejected ? 0.78 : 1,
        borderColor: isRejected ? 'error.main' : 'divider',
      }}
    >
      <CardContent>
        <Stack spacing={2}>
          <Stack spacing={1.5}>
            <Stack
              spacing={1}
              useFlexGap
              sx={(theme) => ({
                flexDirection: 'column',
                alignItems: 'stretch',
                [theme.breakpoints.up('sm')]: {
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                },
              })}
            >
              <Typography variant="h6" component="h3" sx={{ flex: 1, minWidth: 0 }}>
                #{index + 1} — {ticket.summary}
              </Typography>

              {!readOnly && !alreadyCreated && (
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexShrink: 0 }}>
                  {isRejected ? (
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<UndoIcon />}
                      disabled={isCreating}
                      aria-label={`Restore ${ticket.summary}`}
                      data-testid={`restore-draft-ticket-${ticket.id}`}
                      onClick={() => onRestore(ticket.id)}
                    >
                      Restore
                    </Button>
                  ) : (
                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      startIcon={<BlockIcon />}
                      disabled={isCreating}
                      aria-label={`Reject ${ticket.summary}`}
                      data-testid={`reject-draft-ticket-${ticket.id}`}
                      onClick={() => onReject(ticket.id)}
                    >
                      Reject
                    </Button>
                  )}
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<EditOutlinedIcon />}
                    disabled={isCreating || isRejected}
                    aria-label={`Edit ${ticket.summary}`}
                    data-testid={`edit-draft-ticket-${ticket.id}`}
                    onClick={() => onEdit(ticket)}
                  >
                    Edit
                  </Button>
                </Stack>
              )}
            </Stack>

            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {alreadyCreated && (
                <Chip
                  label={jiraKey ? `In Jira · ${jiraKey}` : 'Created in Jira'}
                  color="success"
                  size="small"
                />
              )}
              {isRejected && <Chip label="Rejected" color="error" size="small" />}
              <Chip label={typeBadge.label} color={typeBadge.color} size="small" />
              <Chip
                label={priorityBadge.label}
                color={priorityBadge.color}
                size="small"
                variant="outlined"
              />
              <Chip
                label={assigneeLabel}
                color={ticket.assignee ? 'success' : 'default'}
                size="small"
                variant="outlined"
              />
              <Chip label="Auto-Generated" size="small" variant="outlined" />
            </Stack>
          </Stack>

          {alreadyCreated && (
            <Typography variant="body2" role="status" sx={{ color: 'success.main' }}>
              This ticket is already in Jira.
            </Typography>
          )}

          {isRejected && (
            <Typography variant="body2" role="status" sx={{ color: 'error.main' }}>
              Rejected. This ticket will not be created in Jira.
            </Typography>
          )}

          <Typography variant="body1" color={isRejected ? 'text.secondary' : 'text.primary'}>
            {ticket.description}
          </Typography>

          {ticket.acceptanceCriteria.length > 0 && (
            <Box>
              <Typography variant="subtitle2" component="h4" sx={{ mb: 0.5 }}>
                Acceptance Criteria
              </Typography>
              <List dense disablePadding>
                {ticket.acceptanceCriteria.map((criterion) => (
                  <ListItem key={criterion} disableGutters sx={{ py: 0.25 }}>
                    <ListItemText primary={`• ${criterion}`} />
                  </ListItem>
                ))}
              </List>
            </Box>
          )}

          <SourceTranscriptQuote quote={ticket.sourceQuote} />
        </Stack>
      </CardContent>
    </Card>
  )
}
