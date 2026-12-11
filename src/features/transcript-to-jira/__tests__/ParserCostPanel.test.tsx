import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EleksUIThemeProvider } from '@eleks-ui/theme'
import type { TranscriptParserUsage } from '../../../shared/parserUsage'
import { ParserCostPanel } from '../components/ParserCostPanel'
import { ParseCostOutcome, type ParseCostRecord } from '../types/workflow.types'

const sonnetUsage: TranscriptParserUsage = {
  model: 'claude-sonnet-5-5',
  turns: 2,
  inputTokens: 1_200,
  outputTokens: 30,
  cacheReadTokens: 100,
  cacheWriteTokens: 100,
  costUsd: 0.00311,
  currency: 'USD',
}

const failedUsage: TranscriptParserUsage = {
  ...sonnetUsage,
  turns: 1,
  costUsd: 0.0024,
}

function record(
  overrides: Partial<ParseCostRecord> & Pick<ParseCostRecord, 'id' | 'usage' | 'outcome'>,
): ParseCostRecord {
  return {
    recordedAt: '2026-12-11T15:00:00.000Z',
    ticketCount: 1,
    ...overrides,
  }
}

describe('ParserCostPanel', () => {
  it('stays hidden until a parse request has been recorded', () => {
    const { container } = render(
      <EleksUIThemeProvider>
        <ParserCostPanel records={[]} onClear={vi.fn()} />
      </EleksUIThemeProvider>,
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('shows each request cost, the session total, and clears the history', async () => {
    const user = userEvent.setup()
    const onClear = vi.fn()
    const records: readonly ParseCostRecord[] = [
      record({
        id: 'latest',
        outcome: ParseCostOutcome.Success,
        ticketCount: 2,
        usage: sonnetUsage,
      }),
      record({
        id: 'failed',
        outcome: ParseCostOutcome.Error,
        ticketCount: null,
        usage: failedUsage,
      }),
    ]

    render(
      <EleksUIThemeProvider>
        <ParserCostPanel records={records} onClear={onClear} />
      </EleksUIThemeProvider>,
    )

    expect(screen.getByTestId('parser-cost-session-total')).toHaveTextContent('Session $0.00551')
    expect(screen.getByText('$0.00311')).toBeInTheDocument()
    expect(screen.getByText('$0.0024')).toBeInTheDocument()
    expect(screen.getAllByText(/1,200 input/)).toHaveLength(2)
    expect(screen.getByText('Parsed')).toBeInTheDocument()
    expect(screen.getByText('Failed')).toBeInTheDocument()
    expect(screen.getByText('Latest')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onClear).toHaveBeenCalledOnce()
  })

  it('explains when a model rate is missing', () => {
    render(
      <EleksUIThemeProvider>
        <ParserCostPanel
          records={[
            record({
              id: 'unpriced',
              outcome: ParseCostOutcome.Success,
              usage: { ...sonnetUsage, model: 'custom-model', costUsd: null },
            }),
          ]}
          onClear={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(screen.getByText('Cost unavailable')).toBeInTheDocument()
    expect(screen.getByTestId('parser-cost-session-total')).toHaveTextContent(
      'Session total unavailable',
    )
    expect(screen.getByText(/no rate in the price table/i)).toBeInTheDocument()
  })
})
