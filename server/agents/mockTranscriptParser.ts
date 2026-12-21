import { applyBoardContextToTickets } from '../../src/shared/applyBoardContext.ts'
import { emptyParserUsage } from '../../src/shared/parserUsage.ts'
import type {
  DraftTicket,
  JiraBoardMetadata,
  TranscriptParserResult,
} from '../../src/shared/ticket.types.ts'
import { FALLBACK_BOARD_METADATA } from '../../src/shared/ticket.types.ts'
import { MOCK_BOARD_MEMBERS } from '../services/jiraClient.ts'

const MOCK_BOARD: JiraBoardMetadata = {
  ...FALLBACK_BOARD_METADATA,
  projectKey: 'KAN',
  boardId: 1,
  members: [...MOCK_BOARD_MEMBERS],
}

/**
 * Deterministic stand-in used when the server is started with MOCK_EXTERNAL_APIS=true.
 * Playwright and local demos depend on these summaries. Do not call this from the
 * production parser; the app factory selects it before the Claude agent runs.
 */
export function createMockParsedTickets(
  transcriptText: string,
  board: JiraBoardMetadata = MOCK_BOARD,
): TranscriptParserResult {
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

  const tickets: readonly DraftTicket[] = applyBoardContextToTickets(
    [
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
        assigneeName: spokenOwnerName(normalized, ['Alex']),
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
        assigneeName: spokenOwnerName(normalized, ['Maya']),
      },
    ],
    board,
    normalized,
  )

  return {
    tickets,
    usage: emptyParserUsage('mock'),
  }
}

function spokenOwnerName(transcriptText: string, candidates: readonly string[]): string | null {
  const haystack = transcriptText.toLowerCase()
  return candidates.find((name) => haystack.includes(name.toLowerCase())) ?? null
}
