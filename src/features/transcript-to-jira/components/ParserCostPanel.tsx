import {
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Heading,
  Stack,
  Typography,
} from '@eleks-ui/components'
import type { TranscriptParserUsage } from '../../../shared/ticket.types'
import { ParseCostOutcome, type ParseCostRecord } from '../types/workflow.types'
import { formatTokenCount, formatUsd } from '../utils/formatUsd'

const OUTCOME_BADGE = {
  [ParseCostOutcome.Success]: { label: 'Parsed', color: 'success' },
  [ParseCostOutcome.Error]: { label: 'Failed', color: 'error' },
} as const

export interface ParserCostPanelProps {
  readonly records: readonly ParseCostRecord[]
  readonly onClear: () => void
}

export function ParserCostPanel({ records, onClear }: ParserCostPanelProps) {
  if (records.length === 0) {
    return null
  }

  const sessionCostUsd = records.every((record) => record.usage.costUsd !== null)
    ? records.reduce((total, record) => total + (record.usage.costUsd ?? 0), 0)
    : null

  return (
    <Card variant="outlined" data-testid="parser-cost-panel">
      <CardContent>
        <Stack spacing={2.5}>
          <Heading
            variant="section"
            title="Parser cost"
            subtitle="Estimated Claude spend for each transcript parse in this session, using published token rates."
            actions={
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="body2" color="text.secondary" data-testid="parser-cost-session-total">
                  {sessionCostUsd === null
                    ? 'Session total unavailable'
                    : `Session ${formatUsd(sessionCostUsd)}`}
                </Typography>
                <Button variant="text" size="small" onClick={onClear}>
                  Clear
                </Button>
              </Stack>
            }
            divider
          />

          <Stack spacing={2} aria-live="polite">
            {records.map((record, index) => (
              <Stack key={record.id} spacing={2}>
                {index > 0 && <Divider />}
                <ParseCostRow record={record} isLatest={index === 0} />
              </Stack>
            ))}
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  )
}

function ParseCostRow({
  record,
  isLatest,
}: {
  readonly record: ParseCostRecord
  readonly isLatest: boolean
}) {
  const outcome = OUTCOME_BADGE[record.outcome]
  const recordedAt = new Date(record.recordedAt).toLocaleString()

  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="subtitle1" component="p">
          {formatCost(record.usage)}
        </Typography>
        <Chip label={outcome.label} color={outcome.color} size="small" />
        {isLatest && <Chip label="Latest" size="small" variant="outlined" />}
        <Chip label={record.usage.model || 'Unknown model'} size="small" variant="outlined" />
      </Stack>

      <Typography variant="body2" color="text.secondary">
        {describeRequest(record)}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="p">
        {recordedAt}
        {record.usage.model === 'mock'
          ? ' · Mock parser with a $0.00 Claude charge.'
          : record.usage.costUsd === null
            ? ' · Token counts are recorded. This model has no rate in the price table.'
            : ''}
      </Typography>
    </Stack>
  )
}

function formatCost(usage: TranscriptParserUsage): string {
  return usage.costUsd === null ? 'Cost unavailable' : formatUsd(usage.costUsd)
}

function describeRequest(record: ParseCostRecord): string {
  const { usage, ticketCount } = record
  const tickets =
    ticketCount === null ? 'No tickets returned' : `${ticketCount} ticket(s)`
  return [
    tickets,
    `${usage.turns} model turn(s)`,
    `${formatTokenCount(usage.inputTokens)} input`,
    `${formatTokenCount(usage.outputTokens)} output`,
    `${formatTokenCount(usage.cacheReadTokens)} cache read`,
    `${formatTokenCount(usage.cacheWriteTokens)} cache write`,
  ].join(' · ')
}
