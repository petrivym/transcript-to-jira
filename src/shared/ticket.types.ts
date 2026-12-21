import type { TranscriptParserUsage } from './parserUsage'

export type { TranscriptParserUsage } from './parserUsage'

export const TICKET_PRIORITIES = ['Highest', 'High', 'Medium', 'Low', 'Lowest'] as const
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]

export const TICKET_TYPES = ['Story', 'Task', 'Bug'] as const
export type DefaultTicketType = (typeof TICKET_TYPES)[number]
/** Jira issue type name. Constrained at parse/create time to types that exist on the board. */
export type TicketType = string

export const AUTO_GENERATED_LABEL = 'Auto-Generated'

export interface TicketAssignee {
  readonly accountId: string
  readonly displayName: string
}

export interface JiraBoardMember {
  readonly accountId: string
  readonly displayName: string
}

export interface JiraBoardMetadata {
  readonly projectKey: string
  readonly boardId: number
  readonly issueTypes: readonly string[]
  readonly members: readonly JiraBoardMember[]
}

export interface DraftTicket {
  readonly id: string
  readonly summary: string
  readonly description: string
  readonly acceptanceCriteria: readonly string[]
  readonly issueType: TicketType
  readonly priority: TicketPriority
  readonly sourceQuote: string
  /** Name spoken in the transcript as the owner, or null when nobody was named. */
  readonly assigneeName: string | null
  /** Board member matched from the transcript, or null when the ticket stays unassigned. */
  readonly assignee: TicketAssignee | null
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
  readonly board: JiraBoardMetadata
}

export interface CreateTicketsResponse {
  readonly created: readonly CreatedJiraTicket[]
  readonly failed: readonly TicketCreationFailure[]
}

export const FALLBACK_BOARD_METADATA: JiraBoardMetadata = {
  projectKey: '',
  boardId: 0,
  issueTypes: [...TICKET_TYPES],
  members: [],
}
