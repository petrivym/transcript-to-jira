import type {
  CreatedJiraTicket,
  DraftTicket,
  JiraBoardMetadata,
  TicketCreationFailure,
  TranscriptParserUsage,
} from '../../../shared/ticket.types'

export const ParseCostOutcome = {
  Success: 'success',
  Error: 'error',
} as const

export type ParseCostOutcome = (typeof ParseCostOutcome)[keyof typeof ParseCostOutcome]

export interface ParseCostRecord {
  readonly id: string
  readonly recordedAt: string
  readonly outcome: ParseCostOutcome
  readonly ticketCount: number | null
  readonly usage: TranscriptParserUsage
}

export const WORKFLOW_STEPS = [
  'Input Transcript',
  'Review Parsed Tickets',
  'Created on Jira',
] as const

export type WorkflowStepLabel = (typeof WORKFLOW_STEPS)[number]

export const WorkflowStepIndex = {
  Input: 0,
  Review: 1,
  Created: 2,
} as const

export type WorkflowStepIndex = (typeof WorkflowStepIndex)[keyof typeof WorkflowStepIndex]

export function isWorkflowStepIndex(value: number): value is WorkflowStepIndex {
  return (
    value === WorkflowStepIndex.Input ||
    value === WorkflowStepIndex.Review ||
    value === WorkflowStepIndex.Created
  )
}

/** Ticket draft kept so a finished step can be reopened without parsing again. */
export interface SavedTicketReview {
  readonly tickets: readonly DraftTicket[]
  readonly sourceFileName?: string
  readonly extractedCharacters?: number
  readonly board?: JiraBoardMetadata
}

export type WorkflowPhase =
  | { readonly status: 'idle' }
  | { readonly status: 'parsing' }
  | {
      readonly status: 'review'
      readonly tickets: readonly DraftTicket[]
      readonly sourceFileName?: string
      readonly extractedCharacters: number
      readonly board: JiraBoardMetadata
    }
  | {
      readonly status: 'creating'
      readonly tickets: readonly DraftTicket[]
    }
  | {
      readonly status: 'completed'
      readonly created: readonly CreatedJiraTicket[]
      readonly failed: readonly TicketCreationFailure[]
    }
  | {
      readonly status: 'error'
      readonly stage: 'parse' | 'create'
      readonly message: string
      readonly previousTickets?: readonly DraftTicket[]
    }

export function assertNever(
  value: never,
  message = 'Unhandled workflow state member',
): never {
  throw new Error(`${message}: ${JSON.stringify(value)}`)
}
