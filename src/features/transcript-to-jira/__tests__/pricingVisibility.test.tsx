import { render, screen } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EleksUIThemeProvider } from '@eleks-ui/theme'
import type { DraftTicket } from '../../../shared/ticket.types'
import App from '../../../App'

const parsedTicket: DraftTicket = {
  id: 'draft-1',
  summary: 'Implement OAuth2 login session refresh handler',
  description: 'Update auth middleware to refresh expired access tokens before checkout.',
  acceptanceCriteria: ['Silent token exchange works'],
  issueType: 'Story',
  priority: 'High',
  sourceQuote: 'Users get logged out mid-checkout when the token expires.',
  assigneeName: null,
  assignee: null,
}

const parserUsage = {
  model: 'claude-sonnet-5-5',
  turns: 1,
  inputTokens: 1000,
  outputTokens: 100,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  costUsd: 0.003,
  currency: 'USD' as const,
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderApp(pricingEnabled: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      jsonResponse({
        tickets: [parsedTicket],
        extractedCharacters: 80,
        extractedText: 'Users get logged out mid-checkout when the token expires.',
        usage: parserUsage,
        pricingEnabled,
      }),
    ),
  )

  render(
    <EleksUIThemeProvider>
      <App />
    </EleksUIThemeProvider>,
  )
}

describe('parser pricing visibility', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the parser cost panel when pricing is enabled', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    renderApp(true)

    await user.type(screen.getByRole('textbox', { name: 'Transcript' }), 'Checkout logout')
    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))

    expect(await screen.findByTestId('parser-cost-panel')).toBeInTheDocument()
    expect(screen.getByTestId('parser-cost-session-total')).toHaveTextContent('Session $0.003')
  })

  it('hides the parser cost panel when pricing is disabled', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    renderApp(false)

    await user.type(screen.getByRole('textbox', { name: 'Transcript' }), 'Checkout logout')
    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))

    expect(
      await screen.findByRole('heading', { name: /2\. Review Parsed Tickets/i }),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('parser-cost-panel')).not.toBeInTheDocument()
  })
})
