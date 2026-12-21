import { DraftTicketSchema } from '../../../shared/ticket.schema.ts'
import {
  TICKET_PRIORITIES,
  type DraftTicket,
  type TicketAssignee,
  type TicketPriority,
} from '../../../shared/ticket.types.ts'

export interface TicketEditDraft {
  readonly summary: string
  readonly description: string
  readonly acceptanceCriteria: readonly string[]
  readonly issueType: string
  readonly priority: TicketPriority
  readonly sourceQuote: string
  readonly assigneeName: string | null
  readonly assignee: TicketAssignee | null
}

export interface TicketEditFieldErrors {
  readonly summary?: string
  readonly description?: string
  readonly issueType?: string
  readonly priority?: string
  readonly sourceQuote?: string
  readonly assignee?: string
  readonly acceptanceCriteria?: string
  readonly criteria: Readonly<Record<number, string>>
  readonly form?: string
}

export const EMPTY_TICKET_EDIT_ERRORS: TicketEditFieldErrors = {
  criteria: {},
}

export type TicketEditValidation =
  | { readonly ok: true; readonly ticket: DraftTicket }
  | { readonly ok: false; readonly errors: TicketEditFieldErrors }

interface MutableTicketEditErrors {
  summary?: string
  description?: string
  issueType?: string
  priority?: string
  sourceQuote?: string
  assignee?: string
  acceptanceCriteria?: string
  criteria: Record<number, string>
  form?: string
}

const FIELD_NAMES = [
  'summary',
  'description',
  'issueType',
  'priority',
  'sourceQuote',
  'assignee',
] as const

type NamedTicketField = (typeof FIELD_NAMES)[number]

function isNamedTicketField(value: PropertyKey): value is NamedTicketField {
  return FIELD_NAMES.some((field) => field === value)
}

export function isTicketPriority(value: string): value is TicketPriority {
  return TICKET_PRIORITIES.some((priority) => priority === value)
}

export function isTicketDraftDirty(ticket: DraftTicket, draft: TicketEditDraft): boolean {
  if (
    draft.summary !== ticket.summary ||
    draft.description !== ticket.description ||
    draft.issueType !== ticket.issueType ||
    draft.priority !== ticket.priority ||
    draft.sourceQuote !== ticket.sourceQuote ||
    (draft.assignee?.accountId ?? null) !== (ticket.assignee?.accountId ?? null) ||
    draft.acceptanceCriteria.length !== ticket.acceptanceCriteria.length
  ) {
    return true
  }

  return draft.acceptanceCriteria.some(
    (criterion, index) => criterion !== ticket.acceptanceCriteria[index],
  )
}

function assignIssue(
  errors: MutableTicketEditErrors,
  path: readonly PropertyKey[],
  message: string,
): void {
  const [field, index] = path

  if (field === 'acceptanceCriteria') {
    if (typeof index === 'number') {
      errors.criteria[index] ??= message
      return
    }
    errors.acceptanceCriteria ??= message
    return
  }

  if (isNamedTicketField(field)) {
    errors[field] ??= message
    return
  }

  errors.form = errors.form ? `${errors.form} ${message}` : message
}

export function validateTicketEdit(id: string, draft: TicketEditDraft): TicketEditValidation {
  const candidate = {
    id,
    summary: draft.summary.trim(),
    description: draft.description.trim(),
    acceptanceCriteria: draft.acceptanceCriteria.map((criterion) => criterion.trim()),
    issueType: draft.issueType,
    priority: draft.priority,
    sourceQuote: draft.sourceQuote.trim(),
    assigneeName: draft.assigneeName,
    assignee: draft.assignee,
  }

  const parsed = DraftTicketSchema.safeParse(candidate)
  if (parsed.success) {
    return {
      ok: true,
      ticket: {
        ...parsed.data,
        assigneeName: parsed.data.assigneeName ?? null,
        assignee: parsed.data.assignee ?? null,
      },
    }
  }

  const errors: MutableTicketEditErrors = { criteria: {} }
  for (const issue of parsed.error.issues) {
    assignIssue(errors, issue.path, issue.message)
  }

  return { ok: false, errors }
}
