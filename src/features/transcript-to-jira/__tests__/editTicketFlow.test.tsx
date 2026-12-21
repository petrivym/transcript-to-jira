import { render, screen, within } from '@testing-library/react'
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

describe('edit ticket flow', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps edited ticket fields on the review card and sends them to Jira', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/transcripts/parse')) {
        return jsonResponse({
          tickets: [parsedTicket],
          extractedCharacters: 80,
          extractedText: 'Users get logged out mid-checkout when the token expires.',
          usage: parserUsage,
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

    await user.type(
      screen.getByRole('textbox', { name: 'Transcript' }),
      'Users get logged out mid-checkout when the token expires.',
    )
    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))

    expect(
      await screen.findByRole('heading', { name: /2\. Review Parsed Tickets/i }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: /Edit Implement OAuth2 login session refresh handler/i,
      }),
    )

    const dialog = await screen.findByRole('dialog', { name: 'Edit ticket' })
    const summary = within(dialog).getByRole('textbox', { name: /Summary/i })
    await user.clear(summary)
    await user.type(summary, 'Refresh OAuth tokens before checkout')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(
      await screen.findByRole('heading', { name: /Refresh OAuth tokens before checkout/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: /Implement OAuth2 login session refresh handler/i,
      }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Approve & Create 1 Ticket\(s\) in Jira/i }),
    )

    expect(await screen.findByText('KAN-101')).toBeInTheDocument()
    const createCall = fetchMock.mock.calls.find((call) =>
      String(call[0]).includes('/api/tickets/create'),
    )
    const createBody = JSON.parse(String(createCall?.[1]?.body)) as { tickets: DraftTicket[] }
    expect(createBody.tickets[0]?.summary).toBe('Refresh OAuth tokens before checkout')
    expect(createBody.tickets[0]?.id).toBe('draft-1')
  }, 20_000)

  it('updates the ticket that is retried after Jira creation fails', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    let createAttempts = 0
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/transcripts/parse')) {
        return jsonResponse({
          tickets: [parsedTicket],
          extractedCharacters: 80,
          extractedText: 'Users get logged out mid-checkout when the token expires.',
          usage: parserUsage,
        })
      }

      if (url.includes('/api/tickets/create')) {
        createAttempts += 1
        if (createAttempts === 1) {
          return jsonResponse({ error: 'Jira is temporarily unavailable' }, 503)
        }
        const payload = JSON.parse(String(init?.body)) as { tickets: DraftTicket[] }
        return jsonResponse({
          created: payload.tickets.map((ticket) => ({
            draftId: ticket.id,
            jiraKey: 'KAN-202',
            jiraId: '202',
            summary: ticket.summary,
            selfUrl: 'https://example.atlassian.net/rest/api/3/issue/202',
            browseUrl: 'https://example.atlassian.net/browse/KAN-202',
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

    await user.type(screen.getByRole('textbox', { name: 'Transcript' }), 'Token refresh failed.')
    await user.click(screen.getByRole('button', { name: /Parse transcript to tickets/i }))
    await screen.findByRole('heading', { name: /2\. Review Parsed Tickets/i })
    await user.click(
      screen.getByRole('button', { name: /Approve & Create 1 Ticket\(s\) in Jira/i }),
    )

    expect(await screen.findByText(/Jira is temporarily unavailable/i)).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: /Edit Implement OAuth2 login session refresh handler/i,
      }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Edit ticket' })
    const summary = within(dialog).getByRole('textbox', { name: /Summary/i })
    await user.clear(summary)
    await user.type(summary, 'Retry token refresh after the Jira outage')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(
      await screen.findByRole('heading', { name: /Retry token refresh after the Jira outage/i }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Approve & Create 1 Ticket\(s\) in Jira/i }),
    )
    expect(await screen.findByText('KAN-202')).toBeInTheDocument()

    const successfulCreate = fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes('/api/tickets/create'),
    )[1]
    const createBody = JSON.parse(String(successfulCreate?.[1]?.body)) as {
      tickets: DraftTicket[]
    }
    expect(createBody.tickets[0]?.summary).toBe('Retry token refresh after the Jira outage')
  }, 20_000)
})
