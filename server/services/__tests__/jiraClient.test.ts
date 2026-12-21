import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createJiraCloudServiceClient,
  JiraClientError,
  resolveProjectIssueType,
  type ProjectIssueType,
} from '../jiraClient.ts'

const storyOnlyTypes: readonly ProjectIssueType[] = [
  { name: 'Epic', subtask: false, hierarchyLevel: 1 },
  { name: 'Subtask', subtask: true, hierarchyLevel: -1 },
  { name: 'Story', subtask: false, hierarchyLevel: 0 },
]

const cloudConfig = {
  baseUrl: 'https://example.atlassian.net',
  userEmail: 'dev@example.com',
  apiToken: 'token',
  projectKey: 'SCRUM',
}

const taskInput = {
  draftId: 'draft-1',
  summary: 'Add a healthcheck for Redis',
  description: 'Ping Redis from /api/health/redis.',
  acceptanceCriteria: ['Timeout is 2 seconds'],
  issueType: 'Task' as const,
  priority: 'Medium' as const,
  sourceQuote: 'Add a healthcheck ping for Redis.',
  assigneeName: null,
  assignee: null,
}

describe('resolveProjectIssueType', () => {
  it('keeps an issue type the project already has', () => {
    expect(resolveProjectIssueType('Story', storyOnlyTypes)).toEqual({
      name: 'Story',
      requestedName: 'Story',
      substituted: false,
    })
  })

  it('substitutes Task with the project standard type when Task does not exist', () => {
    expect(resolveProjectIssueType('Task', storyOnlyTypes)).toEqual({
      name: 'Story',
      requestedName: 'Task',
      substituted: true,
    })
  })

  it('refuses to invent a type when the project has no standard issue type', () => {
    expect(() =>
      resolveProjectIssueType('Task', [
        { name: 'Epic', subtask: false, hierarchyLevel: 1 },
      ]),
    ).toThrow(JiraClientError)
  })
})

describe('createJiraCloudServiceClient board placement', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('creates a Task as Story and adds it to the active sprint', async () => {
    const calls: { url: string; method: string; body?: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET'
        const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
        calls.push({ url, method, body })

        if (url.endsWith('/rest/api/3/project/SCRUM')) {
          return jsonResponse({
            issueTypes: [
              { name: 'Epic', subtask: false, hierarchyLevel: 1 },
              { name: 'Subtask', subtask: true, hierarchyLevel: -1 },
              { name: 'Story', subtask: false, hierarchyLevel: 0 },
            ],
          })
        }
        if (url.endsWith('/rest/agile/1.0/board?projectKeyOrId=SCRUM')) {
          return jsonResponse({ values: [{ id: 1, name: 'SCRUM board', type: 'simple' }] })
        }
        if (url.endsWith('/rest/agile/1.0/board/1/sprint?state=active')) {
          return jsonResponse({ values: [{ id: 1, name: 'SCRUM Sprint 1', state: 'active' }] })
        }
        if (url.includes('/rest/api/3/user/assignable/search')) {
          return jsonResponse([
            { accountId: 'acc-alex', displayName: 'Alex Rivera', active: true, accountType: 'atlassian' },
          ])
        }
        if (url.endsWith('/rest/api/3/issue') && method === 'POST') {
          return jsonResponse({ id: '10090', key: 'SCRUM-60', self: 'https://example.atlassian.net/rest/api/3/issue/10090' }, 201)
        }
        if (url.endsWith('/rest/api/3/issue/SCRUM-60/assignee') && method === 'PUT') {
          return new Response(null, { status: 204 })
        }
        if (url.endsWith('/rest/agile/1.0/sprint/1/issue') && method === 'POST') {
          return new Response(null, { status: 204 })
        }
        return jsonResponse({ errorMessages: [`Unexpected ${method} ${url}`] }, 500)
      }),
    )

    const created = await createJiraCloudServiceClient(cloudConfig).createIssue(taskInput)

    expect(created.jiraKey).toBe('SCRUM-60')
    const createCall = calls.find((call) => call.url.endsWith('/rest/api/3/issue'))
    expect(createCall?.body).toMatchObject({
      fields: {
        project: { key: 'SCRUM' },
        issuetype: { name: 'Story' },
        priority: { name: 'Medium' },
        labels: ['Auto-Generated'],
      },
    })
    const createBody = createCall?.body as
      | {
          fields: {
            description: { content: { content?: { text?: string }[] }[] }
          }
        }
      | undefined
    const description = createBody?.fields.description
    expect(description).toBeDefined()
    const note = (description?.content ?? [])
      .flatMap((node) => node.content ?? [])
      .map((part) => part.text)
      .join(' ')
    expect(note).toContain('created as Story')
    expect(calls.some((call) => call.url.endsWith('/rest/agile/1.0/sprint/1/issue'))).toBe(true)
    const sprintCall = calls.find((call) => call.url.endsWith('/rest/agile/1.0/sprint/1/issue'))
    expect(sprintCall?.body).toEqual({ issues: ['SCRUM-60'] })
    const assigneeCall = calls.find((call) => call.url.endsWith('/rest/api/3/issue/SCRUM-60/assignee'))
    expect(assigneeCall?.body).toEqual({ accountId: null })
  })

  it('assigns the issue when the transcript names a board member', async () => {
    const calls: { url: string; method: string; body?: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET'
        const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
        calls.push({ url, method, body })

        if (url.endsWith('/rest/api/3/project/SCRUM')) {
          return jsonResponse({
            issueTypes: [{ name: 'Task', subtask: false, hierarchyLevel: 0 }],
          })
        }
        if (url.endsWith('/rest/agile/1.0/board?projectKeyOrId=SCRUM')) {
          return jsonResponse({ values: [{ id: 1 }] })
        }
        if (url.endsWith('/rest/agile/1.0/board/1/sprint?state=active')) {
          return jsonResponse({ values: [{ id: 1, state: 'active' }] })
        }
        if (url.includes('/rest/api/3/user/assignable/search')) {
          return jsonResponse([
            { accountId: 'acc-alex', displayName: 'Alex Rivera', active: true, accountType: 'atlassian' },
          ])
        }
        if (url.endsWith('/rest/api/3/issue') && method === 'POST') {
          return jsonResponse({ id: '11', key: 'SCRUM-61' }, 201)
        }
        if (url.endsWith('/rest/api/3/issue/SCRUM-61/assignee') && method === 'PUT') {
          return new Response(null, { status: 204 })
        }
        if (url.endsWith('/rest/agile/1.0/sprint/1/issue') && method === 'POST') {
          return new Response(null, { status: 204 })
        }
        return jsonResponse({ errorMessages: [`Unexpected ${method} ${url}`] }, 500)
      }),
    )

    await createJiraCloudServiceClient(cloudConfig).createIssue({
      ...taskInput,
      issueType: 'Task',
      assigneeName: 'Alex',
      sourceQuote: 'Alex: I will add a healthcheck ping for Redis.',
    })

    const assigneeCall = calls.find((call) => call.url.endsWith('/rest/api/3/issue/SCRUM-61/assignee'))
    expect(assigneeCall?.body).toEqual({ accountId: 'acc-alex' })
  })

  it('moves the issue onto a kanban board when the board has no sprints', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? 'GET'} ${url}`)
        if (url.endsWith('/rest/api/3/project/SCRUM')) {
          return jsonResponse({
            issueTypes: [{ name: 'Task', subtask: false, hierarchyLevel: 0 }],
          })
        }
        if (url.includes('/rest/agile/1.0/board?projectKeyOrId=SCRUM')) {
          return jsonResponse({ values: [{ id: 4 }] })
        }
        if (url.endsWith('/sprint?state=active')) {
          return jsonResponse({ errorMessages: ['The board does not support sprints'] }, 400)
        }
        if (url.includes('/rest/api/3/user/assignable/search')) {
          return jsonResponse([])
        }
        if (url.endsWith('/rest/api/3/issue')) {
          return jsonResponse({ id: '10', key: 'SCRUM-2' }, 201)
        }
        if (url.endsWith('/rest/api/3/issue/SCRUM-2/assignee')) {
          return new Response(null, { status: 204 })
        }
        if (url.endsWith('/rest/agile/1.0/board/4/issue')) {
          return new Response(null, { status: 204 })
        }
        return jsonResponse({}, 500)
      }),
    )

    const created = await createJiraCloudServiceClient(cloudConfig).createIssue({
      ...taskInput,
      issueType: 'Task',
    })

    expect(created.jiraKey).toBe('SCRUM-2')
    expect(calls).toContain('POST https://example.atlassian.net/rest/agile/1.0/board/4/issue')
  })
})

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
