import type { TranscriptParserUsage } from './parserUsage'

export type { TranscriptParserUsage } from './parserUsage'

export const TICKET_PRIORITIES = ['Highest', 'High', 'Medium', 'Low', 'Lowest'] as const
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]

export const TICKET_TYPES = ['Story', 'Task', 'Bug'] as const
export type TicketType = (typeof TICKET_TYPES)[number]

export interface DraftTicket {
  readonly id: string
  readonly summary: string
  readonly description: string
  readonly acceptanceCriteria: readonly string[]
  readonly issueType: TicketType
  readonly priority: TicketPriority
  readonly sourceQuote: string
}

export interface CreatedJiraTicket {
  readonly draftId: string
  readonly jiraKey: string
  readonly jiraId: string
  readonly summary: string
  readonly selfUrl: string
  readonly browseUrl: string
}

export interface TicketCreationFailure {
  readonly draftId: string
  readonly summary: string
  readonly error: string
}

export interface TranscriptParserResult {
  readonly tickets: readonly DraftTicket[]
  readonly usage: TranscriptParserUsage
}

export interface ParseTranscriptResponse {
  readonly tickets: readonly DraftTicket[]
  readonly extractedCharacters: number
  readonly sourceFileName?: string
  readonly extractedText: string
  readonly usage: TranscriptParserUsage
  /** False when the server is started with `DISABLE_PRICING=true`. */
  readonly pricingEnabled: boolean
}

export interface CreateTicketsResponse {
  readonly created: readonly CreatedJiraTicket[]
  readonly failed: readonly TicketCreationFailure[]
}
