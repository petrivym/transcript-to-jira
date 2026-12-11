import type {
  CreatedJiraTicket,
  CreateTicketsResponse,
  DraftTicket,
  TicketCreationFailure,
} from '../../src/shared/ticket.types.ts'
import {
  draftTicketToCreateInput,
  resolveDefaultJiraClient,
  type JiraServiceClient,
} from './jiraClient.ts'

const DEFAULT_CONCURRENCY = 5

export interface CreateApprovedTicketsOptions {
  readonly jiraClient?: JiraServiceClient
  readonly concurrency?: number
}

export class JiraTicketCreatorError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode = 502) {
    super(message)
    this.name = 'JiraTicketCreatorError'
    this.statusCode = statusCode
  }
}

/**
 * Deterministic Option B batch creator: maps approved DraftTickets directly to
 * Jira REST API calls with bounded concurrency. Zero LLM tokens, exact field fidelity.
 */
export async function createApprovedTickets(
  approvedTickets: readonly DraftTicket[],
  options: CreateApprovedTicketsOptions = {},
): Promise<CreateTicketsResponse> {
  if (approvedTickets.length === 0) {
    throw new JiraTicketCreatorError('At least one approved ticket is required.', 400)
  }

  const jiraClient = options.jiraClient ?? resolveDefaultJiraClient()
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY)

  const uniqueTickets = dedupeByDraftId(approvedTickets)
  const created: CreatedJiraTicket[] = []
  const failed: TicketCreationFailure[] = []

  for (let index = 0; index < uniqueTickets.length; index += concurrency) {
    const batch = uniqueTickets.slice(index, index + concurrency)
    const outcomes = await Promise.allSettled(
      batch.map((ticket) => jiraClient.createIssue(draftTicketToCreateInput(ticket))),
    )

    outcomes.forEach((outcome, outcomeIndex) => {
      const sourceTicket = batch[outcomeIndex]!
      if (outcome.status === 'fulfilled') {
        created.push(outcome.value)
        return
      }

      failed.push({
        draftId: sourceTicket.id,
        summary: sourceTicket.summary,
        error:
          outcome.reason instanceof Error
            ? outcome.reason.message
            : 'Unknown Jira creation error',
      })
    })
  }

  return { created, failed }
}

function dedupeByDraftId(tickets: readonly DraftTicket[]): readonly DraftTicket[] {
  const seen = new Map<string, DraftTicket>()
  for (const ticket of tickets) {
    if (!seen.has(ticket.id)) {
      seen.set(ticket.id, ticket)
    }
  }
  return Array.from(seen.values())
}
