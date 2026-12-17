import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  Heading,
  Link,
  Stack,
  Typography,
} from '@eleks-ui/components'
import type {
  CreatedJiraTicket,
  TicketCreationFailure,
} from '../../../shared/ticket.types'
import { StickyActionBar } from './StickyActionBar'

export interface CreatedTicketsSummaryProps {
  readonly created: readonly CreatedJiraTicket[]
  readonly failed: readonly TicketCreationFailure[]
  readonly onReset: () => void
}

export function CreatedTicketsSummary({
  created,
  failed,
  onReset,
}: CreatedTicketsSummaryProps) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={3}>
          <Heading
            variant="section"
            title="3. Jira Board Creation Summary"
            subtitle="Your approved tickets were created directly on the target Jira project board."
            divider
          />

          {created.length > 0 && (
            <Alert severity="success" title="Tickets created on Jira board">
              Successfully created {created.length} Jira issue(s). Click any issue key below to open it directly in Jira.
            </Alert>
          )}

          {failed.length > 0 && (
            <Alert severity="warning" title="Some tickets could not be created">
              {failed.length} ticket(s) encountered an error: {failed.map((item) => `${item.summary} (${item.error})`).join('; ')}
            </Alert>
          )}

          <Stack spacing={1.5}>
            {created.map((ticket) => (
              <Card
                key={ticket.jiraKey}
                variant="outlined"
                data-testid={`created-jira-ticket-${ticket.jiraKey}`}
              >
                <CardContent>
                  <Stack
                    spacing={1.5}
                    useFlexGap
                    sx={(theme) => ({
                      flexDirection: 'column',
                      [theme.breakpoints.up('sm')]: {
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      },
                    })}
                  >
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                      <Chip label={ticket.jiraKey} color="success" size="small" />
                      <Typography variant="subtitle1" component="h3">
                        {ticket.summary}
                      </Typography>
                    </Stack>

                    <Link
                      href={ticket.browseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      underline="hover"
                      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                    >
                      Open {ticket.jiraKey} in Jira
                      <OpenInNewIcon fontSize="small" />
                    </Link>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>

          <StickyActionBar>
            <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                startIcon={<AddCircleOutlineIcon />}
                onClick={onReset}
              >
                Parse Another Transcript
              </Button>
            </Stack>
          </StickyActionBar>
        </Stack>
      </CardContent>
    </Card>
  )
}
