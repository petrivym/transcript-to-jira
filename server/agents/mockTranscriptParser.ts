import { emptyParserUsage } from '../../src/shared/parserUsage.ts'
import type { DraftTicket, TranscriptParserResult } from '../../src/shared/ticket.types.ts'

/**
 * Deterministic stand-in used when the server is started with MOCK_EXTERNAL_APIS=true.
 * Playwright and local demos depend on these summaries. Do not call this from the
 * production parser; the app factory selects it before the Claude agent runs.
 */
export function createMockParsedTickets(transcriptText: string): TranscriptParserResult {
  const normalized = transcriptText.trim()
  if (
    normalized.toLowerCase().includes('[no_tasks]') ||
    normalized.toLowerCase().includes('watercooler')
  ) {
    return {
      tickets: [],
      usage: emptyParserUsage('mock'),
    }
  }

  const firstLine =
    normalized
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? 'Transcript excerpt'

  const tickets: readonly DraftTicket[] = [
    {
      id: 'draft-1',
      summary: 'Implement OAuth2 login session refresh handler',
      description:
        'Update authentication middleware so expired access tokens automatically refresh without dropping active user sessions.',
      acceptanceCriteria: [
        'Expired access tokens trigger a silent refresh token exchange',
        'Failed refresh redirects user to the login screen with a clear session-expired alert',
      ],
      issueType: 'Story',
      priority: 'High',
      sourceQuote: firstLine.slice(0, 180),
    },
    {
      id: 'draft-2',
      summary: 'Fix mobile layout overflow on ticket review cards',
      description:
        'Resolve horizontal scrollbar appearing on screens narrower than 444px when long acceptance criteria items are rendered.',
      acceptanceCriteria: [
        'Ticket cards wrap long text cleanly on mobile viewports',
        'Action buttons stack vertically on mobile screens',
      ],
      issueType: 'Bug',
      priority: 'Medium',
      sourceQuote: firstLine.slice(0, 180),
    },
  ]

  return {
    tickets,
    usage: emptyParserUsage('mock'),
  }
}
