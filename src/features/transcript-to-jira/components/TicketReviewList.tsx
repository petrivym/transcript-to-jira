import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import EditNoteIcon from '@mui/icons-material/EditNote'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Heading,
  List,
  ListItem,
  ListItemText,
  NoResultState,
  Skeleton,
  Stack,
  Typography,
} from '@eleks-ui/components'
import type {
  DraftTicket,
  TicketPriority,
  TicketType,
} from '../../../shared/ticket.types'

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

const ISSUE_TYPE_BADGE_MAP: Record<TicketType, ChipBadgeConfig> = {
  Story: { label: 'Story', color: 'primary' },
  Task: { label: 'Task', color: 'info' },
  Bug: { label: 'Bug', color: 'error' },
}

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

export interface TicketReviewListProps {
  readonly tickets: readonly DraftTicket[]
  readonly sourceFileName?: string
  readonly extractedCharacters?: number
  readonly isCreating: boolean
  readonly errorMessage?: string
  readonly onApproveAll: () => void
  readonly onRejectAndEdit: () => void
  readonly onDiscardAll: () => void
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
}: TicketReviewListProps) {
  const subtitleParts: string[] = [
    `${tickets.length} ticket(s) extracted by Transcript Parser Claude Agent`,
  ]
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
                {tickets.map((ticket, index) => {
                  const typeBadge = ISSUE_TYPE_BADGE_MAP[ticket.issueType]
                  const priorityBadge = PRIORITY_BADGE_MAP[ticket.priority]

                  return (
                    <Card
                      key={ticket.id}
                      variant="outlined"
                      data-testid={`draft-ticket-card-${ticket.id}`}
                    >
                      <CardContent>
                        <Stack spacing={2}>
                          <Stack
                            spacing={1}
                            useFlexGap
                            sx={(theme) => ({
                              flexDirection: 'column',
                              [theme.breakpoints.up('sm')]: {
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                              },
                            })}
                          >
                            <Typography variant="h6" component="h3">
                              #{index + 1} — {ticket.summary}
                            </Typography>

                            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                              <Chip
                                label={typeBadge.label}
                                color={typeBadge.color}
                                size="small"
                              />
                              <Chip
                                label={priorityBadge.label}
                                color={priorityBadge.color}
                                size="small"
                                variant="outlined"
                              />
                            </Stack>
                          </Stack>

                          <Typography variant="body1" color="text.primary">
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

                          <Box
                            sx={{
                              p: 1.5,
                              bgcolor: 'action.hover',
                              borderRadius: 1,
                              borderLeft: 3,
                              borderColor: 'primary.main',
                            }}
                          >
                            <Typography variant="caption" color="text.secondary" component="p">
                              Source Transcript Quote: &ldquo;{ticket.sourceQuote}&rdquo;
                            </Typography>
                          </Box>
                        </Stack>
                      </CardContent>
                    </Card>
                  )
                })}
              </Stack>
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
                      disabled={isCreating}
                      onClick={onApproveAll}
                    >
                      {isCreating
                        ? 'Creating tickets in Jira...'
                        : `Approve & Create ${tickets.length} Ticket(s) in Jira`}
                    </Button>
                  </Stack>
                </Stack>
              </>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  )
}
