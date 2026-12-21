import { applyBoardContextToTicket } from '../../src/shared/applyBoardContext.ts'
import { AUTO_GENERATED_LABEL, TICKET_PRIORITIES, TICKET_TYPES } from '../../src/shared/ticket.types.ts'
import type {
  CreatedJiraTicket,
  DraftTicket,
  JiraBoardMember,
  JiraBoardMetadata,
} from '../../src/shared/ticket.types.ts'

const JIRA_REQUEST_TIMEOUT_MS = 15_000
const ASSIGNABLE_USER_PAGE_SIZE = 50
const ASSIGNABLE_USER_MAX_PAGES = 20

export interface CreateJiraIssueInput {
  readonly draftId: string
  readonly summary: string
  readonly description: string
  readonly acceptanceCriteria: readonly string[]
  readonly issueType: DraftTicket['issueType']
  readonly priority: DraftTicket['priority']
  readonly sourceQuote: string
  readonly assigneeName: string | null
  readonly assignee: DraftTicket['assignee']
}

export interface JiraProjectMetadata {
  readonly projectKey: string
  readonly baseUrl: string
  readonly supportedIssueTypes: readonly string[]
  readonly supportedPriorities: readonly string[]
}

export interface JiraServiceClient {
  getProjectMetadata(): Promise<JiraProjectMetadata>
  getBoardMetadata(): Promise<JiraBoardMetadata>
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
  readonly attrs?: { readonly level: number }
  readonly content?: readonly AdfNode[]
}

export interface ProjectIssueType {
  readonly name: string
  readonly subtask: boolean
  readonly hierarchyLevel: number
}

export interface ResolvedIssueType {
  readonly name: string
  readonly requestedName: string
  readonly substituted: boolean
}

export class JiraClientError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode = 502) {
    super(message)
    this.name = 'JiraClientError'
    this.statusCode = statusCode
  }
}

/**
 * Use the requested type when the board has it. Otherwise pick a standard
 * work-item type that the board actually exposes.
 */
export function resolveProjectIssueType(
  requestedName: string,
  available: readonly ProjectIssueType[],
): ResolvedIssueType {
  const standardTypes = available.filter((type) => !type.subtask && type.hierarchyLevel === 0)
  const exact = standardTypes.find(
    (type) => type.name.localeCompare(requestedName, undefined, { sensitivity: 'accent' }) === 0,
  )
  if (exact) {
    return { name: exact.name, requestedName, substituted: false }
  }

  const preferredFallback = ['Task', 'Story', 'Bug']
    .map((candidate) =>
      standardTypes.find(
        (type) => type.name.localeCompare(candidate, undefined, { sensitivity: 'accent' }) === 0,
      ),
    )
    .find((type) => type !== undefined)

  const fallback = preferredFallback ?? standardTypes[0]
  if (!fallback) {
    const names = available.map((type) => type.name).join(', ') || 'none'
    throw new JiraClientError(
      `Jira project has no standard issue type that can represent "${requestedName}". Available types: ${names}.`,
      400,
    )
  }

  return { name: fallback.name, requestedName, substituted: true }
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
    assigneeName: ticket.assigneeName,
    assignee: ticket.assignee,
  }
}

export function buildAtlassianDocumentDescription(
  ticket: CreateJiraIssueInput,
  options?: { readonly issueTypeNote?: string },
): AdfNode {
  const content: AdfNode[] = [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: ticket.description }],
    },
  ]

  if (ticket.acceptanceCriteria.length > 0) {
    content.push({
      type: 'heading',
      attrs: { level: 3 },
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

  if (options?.issueTypeNote) {
    content.push({
      type: 'paragraph',
      content: [{ type: 'text', text: options.issueTypeNote }],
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

interface BoardTarget {
  readonly boardId: number
  readonly activeSprintId: number | null
}

export const MOCK_BOARD_MEMBERS: readonly JiraBoardMember[] = [
  { accountId: 'mock-sarah', displayName: 'Sarah Patel' },
  { accountId: 'mock-alex', displayName: 'Alex Rivera' },
  { accountId: 'mock-maya', displayName: 'Maya Chen' },
]

export function createJiraCloudServiceClient(config: JiraEnvConfig): JiraServiceClient {
  const normalizedBaseUrl = config.baseUrl.replace(/\/+$/, '')
  const authHeader = `Basic ${Buffer.from(`${config.userEmail}:${config.apiToken}`).toString('base64')}`
  let issueTypesPromise: Promise<readonly ProjectIssueType[]> | undefined
  let boardTargetPromise: Promise<BoardTarget> | undefined
  let boardMembersPromise: Promise<readonly JiraBoardMember[]> | undefined

  async function jiraFetch(path: string, init?: RequestInit): Promise<Response> {
    return fetch(`${normalizedBaseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      },
      signal: AbortSignal.timeout(JIRA_REQUEST_TIMEOUT_MS),
    })
  }

  async function readJiraError(response: Response): Promise<string> {
    const errorText = await response.text()
    return `Jira API responded with HTTP ${response.status}: ${errorText || response.statusText}`
  }

  function loadIssueTypes(): Promise<readonly ProjectIssueType[]> {
    issueTypesPromise ??= fetchProjectIssueTypes().catch((error: unknown) => {
      issueTypesPromise = undefined
      throw error
    })
    return issueTypesPromise
  }

  async function fetchProjectIssueTypes(): Promise<readonly ProjectIssueType[]> {
    const response = await jiraFetch(
      `/rest/api/3/project/${encodeURIComponent(config.projectKey)}`,
    )
    if (!response.ok) {
      throw new Error(await readJiraError(response))
    }

    const payload = (await response.json()) as {
      issueTypes?: {
        name?: string
        subtask?: boolean
        hierarchyLevel?: number
      }[]
    }

    return (payload.issueTypes ?? []).flatMap((type) => {
      if (typeof type.name !== 'string') {
        return []
      }
      return [
        {
          name: type.name,
          subtask: Boolean(type.subtask),
          hierarchyLevel: type.hierarchyLevel ?? 0,
        },
      ]
    })
  }

  function loadBoardTarget(): Promise<BoardTarget> {
    boardTargetPromise ??= fetchBoardTarget().catch((error: unknown) => {
      boardTargetPromise = undefined
      throw error
    })
    return boardTargetPromise
  }

  async function fetchBoardTarget(): Promise<BoardTarget> {
    const boardsResponse = await jiraFetch(
      `/rest/agile/1.0/board?projectKeyOrId=${encodeURIComponent(config.projectKey)}`,
    )
    if (!boardsResponse.ok) {
      throw new Error(await readJiraError(boardsResponse))
    }

    const boardsPayload = (await boardsResponse.json()) as {
      values?: { id?: number }[]
    }
    const boardId = boardsPayload.values?.find((board) => typeof board.id === 'number')?.id
    if (boardId == null) {
      throw new JiraClientError(
        `No Jira board was found for project ${config.projectKey}.`,
        502,
      )
    }

    const sprintResponse = await jiraFetch(
      `/rest/agile/1.0/board/${boardId}/sprint?state=active`,
    )
    if (sprintResponse.status === 400) {
      return { boardId, activeSprintId: null }
    }
    if (!sprintResponse.ok) {
      throw new Error(await readJiraError(sprintResponse))
    }

    const sprintPayload = (await sprintResponse.json()) as {
      values?: { id?: number }[]
    }
    const activeSprintId =
      sprintPayload.values?.find((sprint) => typeof sprint.id === 'number')?.id ?? null

    return { boardId, activeSprintId }
  }

  function loadBoardMembers(): Promise<readonly JiraBoardMember[]> {
    boardMembersPromise ??= fetchBoardMembers().catch((error: unknown) => {
      boardMembersPromise = undefined
      throw error
    })
    return boardMembersPromise
  }

  async function fetchBoardMembers(): Promise<readonly JiraBoardMember[]> {
    const members: JiraBoardMember[] = []
    const seen = new Set<string>()

    for (let page = 0; page < ASSIGNABLE_USER_MAX_PAGES; page += 1) {
      const startAt = page * ASSIGNABLE_USER_PAGE_SIZE
      const response = await jiraFetch(
        `/rest/api/3/user/assignable/search?project=${encodeURIComponent(config.projectKey)}&startAt=${startAt}&maxResults=${ASSIGNABLE_USER_PAGE_SIZE}`,
      )
      if (!response.ok) {
        throw new Error(await readJiraError(response))
      }

      const payload = (await response.json()) as unknown
      if (!Array.isArray(payload)) {
        throw new JiraClientError('Jira assignable user search returned an unexpected payload.', 502)
      }

      for (const entry of payload) {
        if (typeof entry !== 'object' || entry === null) {
          continue
        }
        const user = entry as {
          accountId?: unknown
          displayName?: unknown
          active?: unknown
          accountType?: unknown
        }
        if (typeof user.accountId !== 'string' || typeof user.displayName !== 'string') {
          continue
        }
        if (user.active === false) {
          continue
        }
        if (typeof user.accountType === 'string' && user.accountType !== 'atlassian') {
          continue
        }
        if (seen.has(user.accountId)) {
          continue
        }
        seen.add(user.accountId)
        members.push({
          accountId: user.accountId,
          displayName: user.displayName,
        })
      }

      if (payload.length < ASSIGNABLE_USER_PAGE_SIZE) {
        break
      }
    }

    return members
  }

  async function loadBoardMetadata(): Promise<JiraBoardMetadata> {
    const [issueTypes, boardTarget, members] = await Promise.all([
      loadIssueTypes(),
      loadBoardTarget(),
      loadBoardMembers(),
    ])

    const standardIssueTypes = issueTypes
      .filter((type) => !type.subtask && type.hierarchyLevel === 0)
      .map((type) => type.name)

    if (standardIssueTypes.length === 0) {
      throw new JiraClientError(
        `Jira board for project ${config.projectKey} has no standard issue types.`,
        502,
      )
    }

    return {
      projectKey: config.projectKey,
      boardId: boardTarget.boardId,
      issueTypes: standardIssueTypes,
      members,
    }
  }

  async function placeCreatedIssueOnBoard(issueKey: string, target: BoardTarget): Promise<void> {
    const path =
      target.activeSprintId == null
        ? `/rest/agile/1.0/board/${target.boardId}/issue`
        : `/rest/agile/1.0/sprint/${target.activeSprintId}/issue`

    const response = await jiraFetch(path, {
      method: 'POST',
      body: JSON.stringify({ issues: [issueKey] }),
    })

    if (!response.ok) {
      throw new Error(
        `Jira issue ${issueKey} was created but could not be placed on the board. ${await readJiraError(response)}`,
      )
    }
  }

  async function assignCreatedIssue(issueKey: string, accountId: string | null): Promise<void> {
    const response = await jiraFetch(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/assignee`, {
      method: 'PUT',
      body: JSON.stringify({ accountId }),
    })

    if (!response.ok) {
      throw new Error(
        `Jira issue ${issueKey} was created but the assignee could not be updated. ${await readJiraError(response)}`,
      )
    }
  }

  return {
    async getProjectMetadata(): Promise<JiraProjectMetadata> {
      const board = await loadBoardMetadata()
      return {
        projectKey: config.projectKey,
        baseUrl: normalizedBaseUrl,
        supportedIssueTypes: [...board.issueTypes],
        supportedPriorities: [...TICKET_PRIORITIES],
      }
    },

    getBoardMetadata: loadBoardMetadata,

    async createIssue(ticket: CreateJiraIssueInput): Promise<CreatedJiraTicket> {
      const [issueTypes, boardTarget, members] = await Promise.all([
        loadIssueTypes(),
        loadBoardTarget(),
        loadBoardMembers(),
      ])
      const resolvedType = resolveProjectIssueType(ticket.issueType, issueTypes)
      const boardTicket = applyBoardContextToTicket(
        {
          id: ticket.draftId,
          summary: ticket.summary,
          description: ticket.description,
          acceptanceCriteria: ticket.acceptanceCriteria,
          issueType: ticket.issueType,
          priority: ticket.priority,
          sourceQuote: ticket.sourceQuote,
          assigneeName: ticket.assigneeName,
          assignee: ticket.assignee,
        },
        {
          projectKey: config.projectKey,
          boardId: boardTarget.boardId,
          issueTypes: issueTypes
            .filter((type) => !type.subtask && type.hierarchyLevel === 0)
            .map((type) => type.name),
          members,
        },
      )

      const response = await jiraFetch('/rest/api/3/issue', {
        method: 'POST',
        body: JSON.stringify({
          fields: {
            project: { key: config.projectKey },
            summary: boardTicket.summary,
            description: buildAtlassianDocumentDescription(ticket, {
              issueTypeNote: resolvedType.substituted
                ? `Requested issue type "${ticket.issueType}" is not available in this Jira project, so this issue was created as ${resolvedType.name}.`
                : undefined,
            }),
            issuetype: { name: resolvedType.name },
            priority: { name: ticket.priority },
            labels: [AUTO_GENERATED_LABEL],
          },
        }),
      })

      if (!response.ok) {
        throw new Error(await readJiraError(response))
      }

      const payload = (await response.json()) as {
        id?: string
        key?: string
        self?: string
      }

      if (!payload.key || !payload.id) {
        throw new Error('Jira API response did not include issue key or id.')
      }

      await assignCreatedIssue(payload.key, boardTicket.assignee?.accountId ?? null)
      await placeCreatedIssueOnBoard(payload.key, boardTarget)

      return {
        draftId: ticket.draftId,
        jiraId: payload.id,
        jiraKey: payload.key,
        summary: boardTicket.summary,
        selfUrl: payload.self ?? `${normalizedBaseUrl}/rest/api/3/issue/${payload.id}`,
        browseUrl: `${normalizedBaseUrl}/browse/${payload.key}`,
      }
    },
  }
}

export function createMockJiraServiceClient(projectKey = 'KAN'): JiraServiceClient {
  let counter = 100
  const baseUrl = 'https://example-team.atlassian.net'
  const board: JiraBoardMetadata = {
    projectKey,
    boardId: 1,
    issueTypes: [...TICKET_TYPES],
    members: [...MOCK_BOARD_MEMBERS],
  }

  return {
    async getProjectMetadata(): Promise<JiraProjectMetadata> {
      return {
        projectKey,
        baseUrl,
        supportedIssueTypes: [...board.issueTypes],
        supportedPriorities: [...TICKET_PRIORITIES],
      }
    },
    async getBoardMetadata(): Promise<JiraBoardMetadata> {
      return board
    },
    async createIssue(ticket: CreateJiraIssueInput): Promise<CreatedJiraTicket> {
      counter += 1
      const jiraKey = `${projectKey}-${counter}`
      const prepared = applyBoardContextToTicket(
        {
          id: ticket.draftId,
          summary: ticket.summary,
          description: ticket.description,
          acceptanceCriteria: ticket.acceptanceCriteria,
          issueType: ticket.issueType,
          priority: ticket.priority,
          sourceQuote: ticket.sourceQuote,
          assigneeName: ticket.assigneeName,
          assignee: ticket.assignee,
        },
        board,
      )
      return {
        draftId: ticket.draftId,
        jiraId: String(10000 + counter),
        jiraKey,
        summary: prepared.summary,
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

export function tryResolveJiraClient(): JiraServiceClient | null {
  try {
    return resolveDefaultJiraClient()
  } catch (error: unknown) {
    if (error instanceof JiraClientError && error.statusCode === 500) {
      return null
    }
    throw error
  }
}
