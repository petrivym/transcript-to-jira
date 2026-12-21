import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EleksUIThemeProvider } from '@eleks-ui/theme'
import type { DraftTicket } from '../../../shared/ticket.types'
import App from '../../../App'

const parsedTicket: DraftTicket = {
  id: 'draft-1',
  summary: 'Implement OAuth2 login session refresh handler',
  description: 'Update auth middleware to refresh expired access tokens.',
  acceptanceCriteria: ['Silent token exchange works'],
  issueType: 'Story',
  priority: 'High',
  sourceQuote: 'We need automatic OAuth2 token refresh.',
  assigneeName: null,
  assignee: null,
}

const parserUsage = {
  model: 'mock',
  turns: 1,
  inputTokens: 10,
  outputTokens: 20,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  costUsd: 0,
  currency: 'USD' as const,
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function stepNav() {
  return screen.getByRole('navigation', { name: 'Workflow progress' })
}

describe('completed step navigation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reopens finished steps without dropping the review or the Jira summary', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    let parseCount = 0
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/transcripts/parse')) {
        parseCount += 1
        return jsonResponse({
          tickets: [parsedTicket],
          extractedCharacters: 42,
          extractedText: 'We need automatic OAuth2 token refresh.',
          usage: parserUsage,
          pricingEnabled: false,
        })
      }

      if (url.includes('/api/tickets/create')) {
        const payload = JSON.parse(String(init?.body)) as { tickets: DraftTicket[] }
        return jsonResponse({
          created: payload.tickets.map((ticket) => ({
            draftId: ticket.id,
            jiraKey: 'KAN-101',
            jiraId: '101',
            summary: ticket.summary,
            selfUrl: 'https://example.atlassian.net/rest/api/3/issue/101',
            browseUrl: 'https://example.atlassian.net/browse/KAN-101',
          })),
          failed: [],
        })
      }

      throw new Error(`Unexpected request ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <EleksUIThemeProvider>
        <App />
      </EleksUIThemeProvider>,
    )

    expect(within(stepNav()).queryByRole('button')).not.toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Transcript' }), 'Token refresh failed.')
    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))
    expect(await screen.findByRole('heading', { name: /2\. Review Parsed Tickets/i })).toBeInTheDocument()

    await user.click(within(stepNav()).getByRole('button', { name: 'Go back to Input Transcript' }))
    expect(screen.getByRole('status')).toHaveTextContent(/Transcript saved with your review/i)
    expect(screen.getByRole('textbox', { name: 'Transcript' })).toHaveValue('Token refresh failed.')

    await user.click(screen.getByRole('button', { name: 'Return to ticket review' }))
    await user.click(
      screen.getByRole('button', {
        name: /Reject Implement OAuth2 login session refresh handler/i,
      }),
    )
    expect(screen.getByText('Rejected')).toBeInTheDocument()

    await user.click(within(stepNav()).getByRole('button', { name: 'Go back to Input Transcript' }))
    await user.click(screen.getByRole('button', { name: 'Return to ticket review' }))
    expect(screen.getByText('Rejected')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: /Restore Implement OAuth2 login session refresh handler/i,
      }),
    )
    await user.click(screen.getByRole('button', { name: /Approve & Create 1 Ticket\(s\) in Jira/i }))
    expect(await screen.findByText('KAN-101')).toBeInTheDocument()

    await user.click(
      within(stepNav()).getByRole('button', { name: 'Go back to Review Parsed Tickets' }),
    )
    expect(screen.getByText(/Rejected tickets are still here/i)).toBeInTheDocument()
    expect(screen.getByText(/In Jira · KAN-101/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Reject Implement OAuth2/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create restored tickets in Jira' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Return to Jira results' }))
    expect(screen.getByText('KAN-101')).toBeInTheDocument()

    await user.click(within(stepNav()).getByRole('button', { name: 'Go back to Input Transcript' }))
    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))
    const dialog = await screen.findByRole('dialog', { name: 'Parse this transcript again?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(parseCount).toBe(1)
    expect(screen.getByRole('textbox', { name: 'Transcript' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Parse this transcript again?' })).getByRole(
        'button',
        { name: 'Parse again' },
      ),
    )
    expect(await screen.findByRole('heading', { name: /2\. Review Parsed Tickets/i })).toBeInTheDocument()
    expect(parseCount).toBe(2)
    expect(within(stepNav()).queryByRole('button', { name: /Created on Jira/i })).not.toBeInTheDocument()
  }, 20_000)

  it('restores a rejected ticket after the other tickets were created and sends only that ticket', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    const keptTicket: DraftTicket = parsedTicket
    const rejectedTicket: DraftTicket = {
      ...parsedTicket,
      id: 'draft-rejected',
      summary: 'Add a retry button for failed checkout',
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/transcripts/parse')) {
        return jsonResponse({
          tickets: [keptTicket, rejectedTicket],
          extractedCharacters: 42,
          extractedText: 'Retry the checkout.',
          usage: parserUsage,
          pricingEnabled: false,
        })
      }
      if (url.includes('/api/tickets/create')) {
        const payload = JSON.parse(String(init?.body)) as { tickets: DraftTicket[] }
        return jsonResponse({
          created: payload.tickets.map((ticket) => ({
            draftId: ticket.id,
            jiraKey: ticket.id === rejectedTicket.id ? 'KAN-202' : 'KAN-101',
            jiraId: ticket.id,
            summary: ticket.summary,
            selfUrl: 'https://example.atlassian.net/rest/api/3/issue/1',
            browseUrl: `https://example.atlassian.net/browse/${ticket.id === rejectedTicket.id ? 'KAN-202' : 'KAN-101'}`,
          })),
          failed: [],
        })
      }
      throw new Error(`Unexpected request ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <EleksUIThemeProvider>
        <App />
      </EleksUIThemeProvider>,
    )

    await user.type(screen.getByRole('textbox', { name: 'Transcript' }), 'Retry the checkout.')
    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))
    expect(await screen.findByRole('heading', { name: /2\. Review Parsed Tickets/i })).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Reject Add a retry button for failed checkout/i }),
    )
    await user.click(screen.getByRole('button', { name: /Approve & Create 1 Ticket\(s\) in Jira/i }))
    expect(await screen.findByText('KAN-101')).toBeInTheDocument()

    await user.click(
      within(stepNav()).getByRole('button', { name: 'Go back to Review Parsed Tickets' }),
    )
    expect(screen.getByText('In Jira · KAN-101')).toBeInTheDocument()
    expect(screen.getByText('Rejected')).toBeInTheDocument()
    expect(screen.getByText(/Add a retry button for failed checkout/i)).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Restore Add a retry button for failed checkout/i }),
    )
    await user.click(screen.getByRole('button', { name: /Create 1 restored ticket\(s\) in Jira/i }))
    expect(await screen.findByText('KAN-202')).toBeInTheDocument()
    expect(screen.getByText('KAN-101')).toBeInTheDocument()

    const createCalls = fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes('/api/tickets/create'),
    )
    const secondBody = JSON.parse(String(createCalls[1]?.[1]?.body)) as { tickets: DraftTicket[] }
    expect(secondBody.tickets.map((ticket) => ticket.id)).toEqual([rejectedTicket.id])
  }, 20_000)
})
