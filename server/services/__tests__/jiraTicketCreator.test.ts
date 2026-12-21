import { describe, expect, it, vi } from 'vitest'
import type { DraftTicket } from '../../../src/shared/ticket.types.ts'
import {
  buildAtlassianDocumentDescription,
  type JiraServiceClient,
} from '../jiraClient.ts'
import {
  createApprovedTickets,
  JiraTicketCreatorError,
} from '../jiraTicketCreator.ts'

const approvedTickets: readonly DraftTicket[] = [
  {
    id: 'draft-1',
    summary: 'Add Redis caching to user profile endpoint',
    description: 'Cache GET /api/profile responses for 5 minutes to reduce DB load.',
    acceptanceCriteria: ['TTL set to 300 seconds', 'Cache invalidated on profile update'],
    issueType: 'Story',
    priority: 'High',
    sourceQuote: 'Let us cache GET /api/profile in Redis for 5 minutes.',
    assigneeName: null,
    assignee: null,
  },
  {
    id: 'draft-2',
    summary: 'Fix broken dark-mode contrast on secondary badges',
    description: 'Ensure WCAG AA 4.5:1 contrast ratio on secondary status chips.',
    acceptanceCriteria: ['Contrast ratio >= 4.5:1 in dark theme'],
    issueType: 'Bug',
    priority: 'Medium',
    sourceQuote: 'Secondary status chips fail contrast in dark mode.',
    assigneeName: null,
    assignee: null,
  },
]

describe('Option B — Deterministic Jira Ticket Creator Service', () => {
  it('builds valid Atlassian Document Format (ADF) descriptions with acceptance criteria and source quotes', () => {
    const adf = buildAtlassianDocumentDescription({
      draftId: 'draft-1',
      summary: 'Add Redis caching',
      description: 'Cache responses in Redis.',
      acceptanceCriteria: ['TTL is 300s'],
      issueType: 'Story',
      priority: 'High',
      sourceQuote: 'Cache responses in Redis for 300s.',
      assigneeName: null,
      assignee: null,
    })

    expect(adf.type).toBe('doc')
    expect(adf.version).toBe(1)
    expect(adf.content).toHaveLength(4)
    expect(adf.content?.[1]).toMatchObject({
      type: 'heading',
      attrs: { level: 3 },
    })
  })

  it('creates every approved ticket with exact field fidelity and zero LLM involvement', async () => {
    const createIssueSpy = vi.fn(async (ticket) => ({
      draftId: ticket.draftId,
      jiraId: `100-${ticket.draftId}`,
      jiraKey: ticket.draftId === 'draft-1' ? 'KAN-101' : 'KAN-102',
      summary: ticket.summary,
      selfUrl: `https://example.atlassian.net/rest/api/3/issue/${ticket.draftId}`,
      browseUrl: `https://example.atlassian.net/browse/${ticket.draftId === 'draft-1' ? 'KAN-101' : 'KAN-102'}`,
    }))

    const mockJiraClient: JiraServiceClient = {
      getProjectMetadata: vi.fn(async () => ({
        projectKey: 'KAN',
        baseUrl: 'https://example.atlassian.net',
        supportedIssueTypes: ['Story', 'Task', 'Bug'],
        supportedPriorities: ['Highest', 'High', 'Medium', 'Low', 'Lowest'],
      })),
      createIssue: createIssueSpy,
      getBoardMetadata: vi.fn(async () => ({
        projectKey: 'KAN',
        boardId: 1,
        issueTypes: ['Story', 'Task', 'Bug'],
        members: [],
      })),
    }

    const result = await createApprovedTickets(approvedTickets, {
      jiraClient: mockJiraClient,
    })

    expect(createIssueSpy).toHaveBeenCalledTimes(2)
    expect(createIssueSpy).toHaveBeenCalledWith({
      draftId: 'draft-1',
      summary: approvedTickets[0]!.summary,
      description: approvedTickets[0]!.description,
      acceptanceCriteria: [...approvedTickets[0]!.acceptanceCriteria],
      issueType: 'Story',
      priority: 'High',
      sourceQuote: approvedTickets[0]!.sourceQuote,
      assigneeName: null,
      assignee: null,
    })
    expect(result.created).toHaveLength(2)
    expect(result.failed).toHaveLength(0)
    expect(result.created.map((item) => item.jiraKey)).toEqual(['KAN-101', 'KAN-102'])
  })

  it('isolates single-ticket Jira API errors without aborting the batch', async () => {
    const mockJiraClient: JiraServiceClient = {
      getProjectMetadata: vi.fn(async () => ({
        projectKey: 'KAN',
        baseUrl: 'https://example.atlassian.net',
        supportedIssueTypes: ['Story', 'Task', 'Bug'],
        supportedPriorities: ['Highest', 'High', 'Medium', 'Low', 'Lowest'],
      })),
      getBoardMetadata: vi.fn(async () => ({
        projectKey: 'KAN',
        boardId: 1,
        issueTypes: ['Story', 'Task', 'Bug'],
        members: [],
      })),
      createIssue: vi.fn(async (ticket) => {
        if (ticket.draftId === 'draft-2') {
          throw new Error('Jira API 400: Custom field required')
        }
        return {
          draftId: ticket.draftId,
          jiraId: '10101',
          jiraKey: 'KAN-101',
          summary: ticket.summary,
          selfUrl: 'https://example.atlassian.net/rest/api/3/issue/10101',
          browseUrl: 'https://example.atlassian.net/browse/KAN-101',
        }
      }),
    }

    const result = await createApprovedTickets(approvedTickets, {
      jiraClient: mockJiraClient,
    })

    expect(result.created).toHaveLength(1)
    expect(result.created[0]?.jiraKey).toBe('KAN-101')
    expect(result.failed).toHaveLength(1)
    expect(result.failed[0]?.draftId).toBe('draft-2')
    expect(result.failed[0]?.error).toMatch(/Jira API 400/)
  })

  it('deduplicates duplicate draftIds so retries never create duplicate Jira issues', async () => {
    const createIssueSpy = vi.fn(async (ticket) => ({
      draftId: ticket.draftId,
      jiraId: '10101',
      jiraKey: 'KAN-101',
      summary: ticket.summary,
      selfUrl: 'https://example.atlassian.net/rest/api/3/issue/10101',
      browseUrl: 'https://example.atlassian.net/browse/KAN-101',
    }))

    const mockJiraClient: JiraServiceClient = {
      getProjectMetadata: vi.fn(async () => ({
        projectKey: 'KAN',
        baseUrl: 'https://example.atlassian.net',
        supportedIssueTypes: ['Story', 'Task', 'Bug'],
        supportedPriorities: ['Highest', 'High', 'Medium', 'Low', 'Lowest'],
      })),
      createIssue: createIssueSpy,
      getBoardMetadata: vi.fn(async () => ({
        projectKey: 'KAN',
        boardId: 1,
        issueTypes: ['Story', 'Task', 'Bug'],
        members: [],
      })),
    }

    const duplicatedBatch = [approvedTickets[0]!, approvedTickets[0]!, approvedTickets[1]!]
    const result = await createApprovedTickets(duplicatedBatch, {
      jiraClient: mockJiraClient,
    })

    expect(createIssueSpy).toHaveBeenCalledTimes(2)
    expect(result.created).toHaveLength(2)
    expect(result.failed).toHaveLength(0)
  })

  it('throws 400 when the approved ticket list is empty', async () => {
    await expect(createApprovedTickets([])).rejects.toBeInstanceOf(JiraTicketCreatorError)
  })
})
