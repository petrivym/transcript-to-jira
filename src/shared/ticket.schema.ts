import { z } from 'zod'
import { TICKET_PRIORITIES, TICKET_TYPES } from './ticket.types.ts'

export const MAX_DRAFT_TICKETS = 25
export const MAX_TICKET_ID_LENGTH = 80
export const MIN_SUMMARY_LENGTH = 3
export const MAX_SUMMARY_LENGTH = 255
export const MIN_DESCRIPTION_LENGTH = 10
export const MAX_DESCRIPTION_LENGTH = 4_000
export const MAX_ACCEPTANCE_CRITERIA = 12
export const MAX_ACCEPTANCE_CRITERION_LENGTH = 500
export const MAX_SOURCE_QUOTE_LENGTH = 2_000
export const MAX_ASSIGNEE_NAME_LENGTH = 120
export const MAX_ISSUE_TYPE_LENGTH = 60
export const MAX_ACCOUNT_ID_LENGTH = 128

export const TicketPrioritySchema = z.enum(TICKET_PRIORITIES)

export const TicketTypeSchema = z
  .string()
  .trim()
  .min(1, 'Issue type is required')
  .max(MAX_ISSUE_TYPE_LENGTH, `Issue type cannot exceed ${MAX_ISSUE_TYPE_LENGTH} characters`)

export const TicketAssigneeSchema = z
  .object({
    accountId: z
      .string()
      .trim()
      .min(1, 'Assignee account id is required')
      .max(MAX_ACCOUNT_ID_LENGTH),
    displayName: z
      .string()
      .trim()
      .min(1, 'Assignee display name is required')
      .max(MAX_ASSIGNEE_NAME_LENGTH),
  })
  .strict()

export const JiraBoardMemberSchema = TicketAssigneeSchema

export const JiraBoardMetadataSchema = z
  .object({
    projectKey: z.string(),
    boardId: z.number().int().nonnegative(),
    issueTypes: z.array(TicketTypeSchema).min(1),
    members: z.array(JiraBoardMemberSchema),
  })
  .strict()

function issueTypeSchemaFor(allowedIssueTypes: readonly string[]) {
  const uniqueTypes = [...new Set(allowedIssueTypes.map((type) => type.trim()).filter(Boolean))]
  const [firstType, ...otherTypes] = uniqueTypes
  if (!firstType) {
    return z.enum(TICKET_TYPES)
  }

  return z.enum([firstType, ...otherTypes])
}

export function createDraftTicketSchema(allowedIssueTypes?: readonly string[]) {
  return z
    .object({
      id: z
        .string()
        .min(1, 'Ticket id is required')
        .max(MAX_TICKET_ID_LENGTH, `Ticket id cannot exceed ${MAX_TICKET_ID_LENGTH} characters`)
        .describe('Unique deterministic slug for the draft ticket, for example "draft-1".'),
      summary: z
        .string()
        .min(MIN_SUMMARY_LENGTH, `Summary must be at least ${MIN_SUMMARY_LENGTH} characters`)
        .max(MAX_SUMMARY_LENGTH, `Summary cannot exceed ${MAX_SUMMARY_LENGTH} characters`)
        .describe(
          'Short imperative restatement of the requested change. No labels or details that were not spoken.',
        ),
      description: z
        .string()
        .min(MIN_DESCRIPTION_LENGTH, `Description must be at least ${MIN_DESCRIPTION_LENGTH} characters`)
        .max(
          MAX_DESCRIPTION_LENGTH,
          `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters`,
        )
        .describe(
          'One or two sentences restating only what the transcript explicitly says. No meeting recap, roles, or unstated scope.',
        ),
      acceptanceCriteria: z
        .array(
          z
            .string()
            .min(1, 'Acceptance criterion cannot be empty')
            .max(MAX_ACCEPTANCE_CRITERION_LENGTH),
        )
        .max(MAX_ACCEPTANCE_CRITERIA)
        .describe(
          'Checks that restate an explicit request or constraint. Empty array when no checkable outcome was stated.',
        ),
      issueType: (allowedIssueTypes
        ? issueTypeSchemaFor(allowedIssueTypes)
        : TicketTypeSchema
      ).describe('Jira issue classification. Use only a type that exists on the target board.'),
      priority: TicketPrioritySchema.describe(
        'Priority inferred from the urgency and impact discussed in the meeting.',
      ),
      sourceQuote: z
        .string()
        .min(1, 'Source quote from transcript is required')
        .max(MAX_SOURCE_QUOTE_LENGTH, `Source quote cannot exceed ${MAX_SOURCE_QUOTE_LENGTH} characters`)
        .describe('Verbatim excerpt from the transcript that justifies this ticket.'),
      assigneeName: z
        .string()
        .trim()
        .max(MAX_ASSIGNEE_NAME_LENGTH)
        .nullable()
        .optional()
        .describe(
          'Person named in the transcript as the owner of this work. Null when nobody was named.',
        ),
      assignee: TicketAssigneeSchema.nullable().optional(),
    })
    .strict()
}

export const DraftTicketSchema = createDraftTicketSchema()

export function createDraftTicketArraySchema(allowedIssueTypes?: readonly string[]) {
  return z
    .array(createDraftTicketSchema(allowedIssueTypes))
    .max(MAX_DRAFT_TICKETS, `A transcript can produce at most ${MAX_DRAFT_TICKETS} tickets.`)
    .refine((tickets) => new Set(tickets.map((ticket) => ticket.id)).size === tickets.length, {
      message: 'Ticket ids must be unique.',
    })
}

export const DraftTicketArraySchema = createDraftTicketArraySchema()

export function createEmitParsedTicketsToolSchema(
  allowedIssueTypes: readonly string[] = TICKET_TYPES,
) {
  return z
    .object({
      tickets: createDraftTicketArraySchema(allowedIssueTypes).describe(
        'Actionable Jira tickets extracted from the transcript. Return an empty array when none exist.',
      ),
    })
    .strict()
}

export const EmitParsedTicketsToolSchema = createEmitParsedTicketsToolSchema()

export const CreatedJiraTicketSchema = z.object({
  draftId: z.string().min(1),
  jiraKey: z.string().min(1),
  jiraId: z.string().min(1),
  summary: z.string().min(1),
  selfUrl: z.string().url(),
  browseUrl: z.string().url(),
})

export const CreateTicketsRequestSchema = z.object({
  tickets: DraftTicketArraySchema.min(1, 'At least one approved ticket is required'),
})
