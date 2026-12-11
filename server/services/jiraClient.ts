import {
  TICKET_PRIORITIES,
  TICKET_TYPES,
  type CreatedJiraTicket,
  type DraftTicket,
} from '../../src/shared/ticket.types.ts'

const JIRA_REQUEST_TIMEOUT_MS = 15_000

export interface CreateJiraIssueInput {
  readonly draftId: string
  readonly summary: string
  readonly description: string
  readonly acceptanceCriteria: readonly string[]
  readonly issueType: DraftTicket['issueType']
  readonly priority: DraftTicket['priority']
  readonly sourceQuote: string
}

export interface JiraProjectMetadata {
  readonly projectKey: string
  readonly baseUrl: string
  readonly supportedIssueTypes: readonly string[]
  readonly supportedPriorities: readonly string[]
}

export interface JiraServiceClient {
  getProjectMetadata(): Promise<JiraProjectMetadata>
  createIssue(ticket: CreateJiraIssueInput): Promise<CreatedJiraTicket>
}

export interface JiraEnvConfig {
  readonly baseUrl: string
  readonly userEmail: string
  readonly apiToken: string
  readonly projectKey: string
}

export interface AdfNode {
  readonly type: string
  readonly version?: number
  readonly text?: string
  readonly content?: readonly AdfNode[]
}

export class JiraClientError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode = 502) {
    super(message)
    this.name = 'JiraClientError'
    this.statusCode = statusCode
  }
}

export function draftTicketToCreateInput(ticket: DraftTicket): CreateJiraIssueInput {
  return {
    draftId: ticket.id,
    summary: ticket.summary,
    description: ticket.description,
    acceptanceCriteria: [...ticket.acceptanceCriteria],
    issueType: ticket.issueType,
    priority: ticket.priority,
    sourceQuote: ticket.sourceQuote,
  }
}

export function buildAtlassianDocumentDescription(ticket: CreateJiraIssueInput): AdfNode {
  const content: AdfNode[] = [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: ticket.description }],
    },
  ]

  if (ticket.acceptanceCriteria.length > 0) {
    content.push({
      type: 'heading',
      content: [{ type: 'text', text: 'Acceptance Criteria' }],
    })
    content.push({
      type: 'bulletList',
      content: ticket.acceptanceCriteria.map((criterion) => ({
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: criterion }],
          },
        ],
      })),
    })
  }

  content.push({
    type: 'blockquote',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: `Transcript Source Quote: "${ticket.sourceQuote}"`,
          },
        ],
      },
    ],
  })

  return {
    type: 'doc',
    version: 1,
    content,
  }
}

export function createJiraCloudServiceClient(config: JiraEnvConfig): JiraServiceClient {
  const normalizedBaseUrl = config.baseUrl.replace(/\/+$/, '')
  const authHeader = `Basic ${Buffer.from(`${config.userEmail}:${config.apiToken}`).toString('base64')}`

  return {
    async getProjectMetadata(): Promise<JiraProjectMetadata> {
      return {
        projectKey: config.projectKey,
        baseUrl: normalizedBaseUrl,
        supportedIssueTypes: [...TICKET_TYPES],
        supportedPriorities: [...TICKET_PRIORITIES],
      }
    },

    async createIssue(ticket: CreateJiraIssueInput): Promise<CreatedJiraTicket> {
      const response = await fetch(`${normalizedBaseUrl}/rest/api/3/issue`, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            project: { key: config.projectKey },
            summary: ticket.summary,
            description: buildAtlassianDocumentDescription(ticket),
            issuetype: { name: ticket.issueType },
            priority: { name: ticket.priority },
          },
        }),
        signal: AbortSignal.timeout(JIRA_REQUEST_TIMEOUT_MS),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(
          `Jira API responded with HTTP ${response.status}: ${errorText || response.statusText}`,
        )
      }

      const payload = (await response.json()) as {
        id?: string
        key?: string
        self?: string
      }

      if (!payload.key || !payload.id) {
        throw new Error('Jira API response did not include issue key or id.')
      }

      return {
        draftId: ticket.draftId,
        jiraId: payload.id,
        jiraKey: payload.key,
        summary: ticket.summary,
        selfUrl: payload.self ?? `${normalizedBaseUrl}/rest/api/3/issue/${payload.id}`,
        browseUrl: `${normalizedBaseUrl}/browse/${payload.key}`,
      }
    },
  }
}

export function createMockJiraServiceClient(projectKey = 'KAN'): JiraServiceClient {
  let counter = 100
  const baseUrl = 'https://example-team.atlassian.net'

  return {
    async getProjectMetadata(): Promise<JiraProjectMetadata> {
      return {
        projectKey,
        baseUrl,
        supportedIssueTypes: [...TICKET_TYPES],
        supportedPriorities: [...TICKET_PRIORITIES],
      }
    },
    async createIssue(ticket: CreateJiraIssueInput): Promise<CreatedJiraTicket> {
      counter += 1
      const jiraKey = `${projectKey}-${counter}`
      return {
        draftId: ticket.draftId,
        jiraId: String(10000 + counter),
        jiraKey,
        summary: ticket.summary,
        selfUrl: `${baseUrl}/rest/api/3/issue/${10000 + counter}`,
        browseUrl: `${baseUrl}/browse/${jiraKey}`,
      }
    },
  }
}

export function resolveDefaultJiraClient(): JiraServiceClient {
  if (process.env.MOCK_EXTERNAL_APIS === 'true') {
    return createMockJiraServiceClient(process.env.JIRA_PROJECT_KEY ?? 'KAN')
  }

  const baseUrl = process.env.JIRA_BASE_URL
  const userEmail = process.env.JIRA_USER_EMAIL
  const apiToken = process.env.JIRA_API_TOKEN
  const projectKey = process.env.JIRA_PROJECT_KEY

  if (!baseUrl || !userEmail || !apiToken || !projectKey) {
    throw new JiraClientError(
      'Jira credentials (JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN, JIRA_PROJECT_KEY) are not configured on the server.',
      500,
    )
  }

  return createJiraCloudServiceClient({
    baseUrl,
    userEmail,
    apiToken,
    projectKey,
  })
}
