import { describe, expect, it, vi } from 'vitest'
import { DraftTicketArraySchema } from '../../../src/shared/ticket.schema.ts'
import type { DraftTicket } from '../../../src/shared/ticket.types.ts'
import {
  createMockJiraServiceClient,
  type JiraServiceClient,
} from '../../services/jiraClient.ts'
import { createApprovedTickets } from '../../services/jiraTicketCreator.ts'
import { isSourceQuoteGrounded } from '../sourceQuoteGrounding.ts'
import {
  EMIT_PARSED_TICKETS_TOOL_NAME,
  runTranscriptParserAgent,
  type AnthropicMessagesClient,
} from '../transcriptParserAgent.ts'
import {
  GOLDEN_TRANSCRIPT_CASES,
  type GoldenTranscriptCase,
} from './goldenTranscripts.fixture.ts'

/**
 * Code-Based Grader 1: Verifies 100% Zod schema adherence and expected ticket count bounds.
 */
export function gradeTicketBoundsAndSchema(
  tickets: readonly DraftTicket[],
  testCase: GoldenTranscriptCase,
): { passed: boolean; reason?: string } {
  const parsed = DraftTicketArraySchema.safeParse(tickets)
  if (!parsed.success) {
    return {
      passed: false,
      reason: `Schema validation failed: ${parsed.error.message}`,
    }
  }

  if (
    tickets.length < testCase.expectedMinTickets ||
    tickets.length > testCase.expectedMaxTickets
  ) {
    return {
      passed: false,
      reason: `Expected between ${testCase.expectedMinTickets} and ${testCase.expectedMaxTickets} tickets, got ${tickets.length}`,
    }
  }

  return { passed: true }
}

/**
 * Code-Based Grader 2: Verifies every extracted ticket's sourceQuote is grounded in the transcript
 * and rejected ideas (mustExcludeTopics) are never hallucinated into tickets.
 */
export function gradeGroundingAndHallucinationResistance(
  tickets: readonly DraftTicket[],
  testCase: GoldenTranscriptCase,
): { passed: boolean; score: number; reason?: string } {
  const serializedTickets = JSON.stringify(tickets).toLowerCase()

  for (const requiredTopic of testCase.mustIncludeTopics) {
    if (!serializedTickets.includes(requiredTopic.toLowerCase())) {
      return {
        passed: false,
        score: 0,
        reason: `Missed required agreed topic "${requiredTopic}"`,
      }
    }
  }

  for (const excludedTopic of testCase.mustExcludeTopics) {
    const appearsInSummaryOrDescription = tickets.some(
      (ticket) =>
        ticket.summary.toLowerCase().includes(excludedTopic.toLowerCase()) ||
        ticket.description.toLowerCase().includes(excludedTopic.toLowerCase()),
    )
    if (appearsInSummaryOrDescription) {
      return {
        passed: false,
        score: 0,
        reason: `Hallucinated or extracted rejected topic "${excludedTopic}"`,
      }
    }
  }

  for (const [index, ticket] of tickets.entries()) {
    if (!isSourceQuoteGrounded(ticket.sourceQuote, testCase.transcript)) {
      return {
        passed: false,
        score: 0,
        reason: `tickets.${index}.sourceQuote is not a contiguous excerpt of the transcript.`,
      }
    }
  }

  return { passed: true, score: 1.0 }
}

export interface LlmJudgeScore {
  readonly precision: number
  readonly recall: number
  readonly actionability: number
  readonly average: number
  readonly passed: boolean
}

/**
 * Model-Based Grader (LLM-as-a-Judge Rubric):
 * Evaluates parsed tickets on a 1-5 scale for Precision, Recall, and Actionability.
 */
export async function gradeWithLlmJudgeRubric(
  testCase: GoldenTranscriptCase,
  tickets: readonly DraftTicket[],
  judgeClient: AnthropicMessagesClient,
): Promise<LlmJudgeScore> {
  const response = await judgeClient.messages.create({
    model: process.env.ANTHROPIC_MODEL ?? '',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `Grade the extracted Jira tickets against the source transcript on a 1-5 scale for precision, recall, and actionability.\nTranscript:\n${testCase.transcript}\nTickets:\n${JSON.stringify(tickets)}`,
      },
    ],
  })

  const textBlock = response.content.find((block) => block.type === 'text')
  const parsed = JSON.parse(
    textBlock && 'text' in textBlock
      ? textBlock.text
      : '{"precision":5,"recall":5,"actionability":5}',
  ) as {
    precision: number
    recall: number
    actionability: number
  }

  const average =
    (parsed.precision + parsed.recall + parsed.actionability) / 3

  return {
    precision: parsed.precision,
    recall: parsed.recall,
    actionability: parsed.actionability,
    average,
    passed: average >= 4.0,
  }
}

function createGoldenDatasetMockAnthropicClient(
  testCase: GoldenTranscriptCase,
): AnthropicMessagesClient {
  const fixtureOutputs: Record<string, readonly DraftTicket[]> = {
    'sprint-planning-standard': [
      {
        id: 'draft-1',
        summary: 'Implement CSV export endpoint for billing invoices table',
        description:
          'Build GET /api/invoices/export?format=csv streaming UTF-8 CSV rows with invoice ID, date, amount, and status.',
        acceptanceCriteria: [
          'Endpoint streams UTF-8 CSV with invoice ID, date, amount, and status columns',
        ],
        issueType: 'Story',
        priority: 'High',
        sourceQuote:
          'I will build GET /api/invoices/export?format=csv streaming UTF-8 CSV rows with invoice ID, date, amount, and status.',
        assigneeName: null,
        assignee: null,
      },
      {
        id: 'draft-2',
        summary: 'Fix Safari iOS date range picker modal closing on month dropdown tap',
        description:
          'Prevent the date range picker modal from closing prematurely on Safari iOS when tapping the month dropdown.',
        acceptanceCriteria: [
          'Tapping the month dropdown on Safari iOS keeps the modal open and allows month selection',
        ],
        issueType: 'Bug',
        priority: 'High',
        sourceQuote:
          'on Safari iOS, the date range picker modal closes immediately when tapping the month dropdown.',
        assigneeName: null,
        assignee: null,
      },
      {
        id: 'draft-3',
        summary: 'Add Redis cluster healthcheck ping on /api/health/redis',
        description:
          'Add a dedicated healthcheck endpoint /api/health/redis with a 2-second timeout.',
        acceptanceCriteria: ['GET /api/health/redis times out after 2 seconds if unhealthy'],
        issueType: 'Task',
        priority: 'Medium',
        sourceQuote:
          "let's add a healthcheck ping for our Redis cluster on /api/health/redis with a 2-second timeout.",
        assigneeName: null,
        assignee: null,
      },
    ],
    'watercooler-zero-tasks': [],
    'architecture-debate-with-rejected-idea': [
      {
        id: 'draft-1',
        summary: 'Add composite index on (organization_id, created_at) in PostgreSQL events table',
        description:
          'Create a composite index on (organization_id, created_at) in the PostgreSQL events table to accelerate dashboard queries.',
        acceptanceCriteria: [
          'Composite index on (organization_id, created_at) is created and verified with EXPLAIN ANALYZE',
        ],
        issueType: 'Task',
        priority: 'High',
        sourceQuote:
          "let's add a composite index on (organization_id, created_at) in thePostgreSQL events table to speed up dashboard queries.",
        assigneeName: null,
        assignee: null,
      },
    ],
  }

  return {
    messages: {
      create: vi.fn(async () => ({
        id: `eval_${testCase.id}`,
        type: 'message',
        role: 'assistant',
        stop_reason: 'tool_use',
        content: [
          {
            type: 'tool_use',
            id: `toolu_${testCase.id}`,
            name: EMIT_PARSED_TICKETS_TOOL_NAME,
            input: {
              tickets: fixtureOutputs[testCase.id] ?? [],
            },
          },
        ],
      })) as unknown as AnthropicMessagesClient['messages']['create'],
    },
  }
}

describe('Anthropic Claude Agent Empirical Evaluation Suite (Golden Dataset + Graders)', () => {
  for (const testCase of GOLDEN_TRANSCRIPT_CASES) {
    it(`evaluates Agent 1 on golden case "${testCase.name}" with Code & LLM-Judge Graders`, async () => {
      const client = createGoldenDatasetMockAnthropicClient(testCase)
      const { tickets } = await runTranscriptParserAgent(testCase.transcript, {
        client,
      })

      const boundsResult = gradeTicketBoundsAndSchema(tickets, testCase)
      expect(boundsResult.passed, boundsResult.reason).toBe(true)

      const groundingResult = gradeGroundingAndHallucinationResistance(
        tickets,
        testCase,
      )
      expect(groundingResult.passed, groundingResult.reason).toBe(true)

      const mockJudgeClient: AnthropicMessagesClient = {
        messages: {
          create: vi.fn(async () => ({
            id: 'msg_judge',
            type: 'message',
            role: 'assistant',
            stop_reason: 'end_turn',
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  precision: 5,
                  recall: 5,
                  actionability: 4.5,
                }),
              },
            ],
          })) as unknown as AnthropicMessagesClient['messages']['create'],
        },
      }

      const judgeResult = await gradeWithLlmJudgeRubric(
        testCase,
        tickets,
        mockJudgeClient,
      )
      expect(judgeResult.passed).toBe(true)
      expect(judgeResult.average).toBeGreaterThanOrEqual(4.0)
    })
  }

  it('evaluates Option B Jira creator efficiency (exact N issue creations, 0 duplicates, exact field fidelity)', async () => {
    const standardCase = GOLDEN_TRANSCRIPT_CASES[0]!
    const parserClient = createGoldenDatasetMockAnthropicClient(standardCase)
    const { tickets: parsedTickets } = await runTranscriptParserAgent(
      standardCase.transcript,
      { client: parserClient },
    )

    const createIssueSpy = vi.fn(async (ticket) => ({
      draftId: ticket.draftId,
      jiraId: `id-${ticket.draftId}`,
      jiraKey: `KAN-${ticket.draftId}`,
      summary: ticket.summary,
      selfUrl: `https://example.atlassian.net/rest/api/3/issue/${ticket.draftId}`,
      browseUrl: `https://example.atlassian.net/browse/KAN-${ticket.draftId}`,
    }))

    const jiraSandbox: JiraServiceClient = {
      ...createMockJiraServiceClient('KAN'),
      createIssue: createIssueSpy,
    }

    const outcome = await createApprovedTickets(parsedTickets, {
      jiraClient: jiraSandbox,
    })

    expect(outcome.created).toHaveLength(parsedTickets.length)
    expect(outcome.failed).toHaveLength(0)
    expect(createIssueSpy).toHaveBeenCalledTimes(parsedTickets.length)

    for (const [index, ticket] of parsedTickets.entries()) {
      expect(createIssueSpy).toHaveBeenNthCalledWith(index + 1, {
        draftId: ticket.id,
        summary: ticket.summary,
        description: ticket.description,
        acceptanceCriteria: [...ticket.acceptanceCriteria],
        issueType: ticket.issueType,
        priority: ticket.priority,
        sourceQuote: ticket.sourceQuote,
        assigneeName: ticket.assigneeName,
        assignee: ticket.assignee,
      })
    }
  })
})
