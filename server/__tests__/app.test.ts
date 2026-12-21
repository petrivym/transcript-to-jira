import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TranscriptParserUsage } from '../../src/shared/parserUsage.ts'
import { emptyParserUsage } from '../../src/shared/parserUsage.ts'
import type { DraftTicket, TranscriptParserResult } from '../../src/shared/ticket.types.ts'
import { TranscriptParserAgentError } from '../agents/transcriptParserAgent.ts'
import { createApp, VERCEL_PARSER_BUDGET_MS } from '../app.ts'
import { createMockJiraServiceClient } from '../services/jiraClient.ts'

const mockJiraClient = createMockJiraServiceClient('KAN')

const sampleUsage: TranscriptParserUsage = {
  model: 'claude-sonnet-5-5',
  turns: 1,
  inputTokens: 1_000,
  outputTokens: 100,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  costUsd: 0.003,
  currency: 'USD',
}

function parsedResult(
  tickets: readonly DraftTicket[],
  usage: TranscriptParserUsage = emptyParserUsage('claude-sonnet-5-5'),
): TranscriptParserResult {
  return { tickets, usage }
}

function restoreEnv(name: string, previous: string | undefined): void {
  if (previous === undefined) {
    delete process.env[name]
  } else {
    process.env[name] = previous
  }
}

const sampleDraftTickets: readonly DraftTicket[] = [
  {
    id: 'draft-1',
    summary: 'Add rate limiting to login endpoint',
    description: 'Protect /api/login against brute-force credential stuffing.',
    acceptanceCriteria: ['Max 5 attempts per minute per IP'],
    issueType: 'Task',
    priority: 'High',
    sourceQuote: 'We must add rate limiting to the login endpoint this sprint.',
    assigneeName: null,
    assignee: null,
  },
]

describe('Express API routes', () => {
  beforeEach(() => {
    vi.stubEnv('DISABLE_PRICING', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('GET /api/health returns service readiness status', async () => {
    const previous = process.env.DISABLE_PRICING
    delete process.env.DISABLE_PRICING

    try {
      const app = createApp({ jiraClient: mockJiraClient })
      const response = await request(app).get('/api/health')

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('status', 'ok')
      expect(response.body).toHaveProperty('services')
      expect(response.body.pricingEnabled).toBe(true)
    } finally {
      restoreEnv('DISABLE_PRICING', previous)
    }
  })

  it('POST /api/transcripts/parse parses pasted transcript text', async () => {
    const parseTranscriptMock = vi.fn(async () => parsedResult(sampleDraftTickets, sampleUsage))
    const app = createApp({
      parseTranscript: parseTranscriptMock,
      jiraClient: mockJiraClient,
    })

    const response = await request(app)
      .post('/api/transcripts/parse')
      .send({
        transcriptText: 'Alice: We must add rate limiting to the login endpoint this sprint.',
      })

    expect(response.status).toBe(200)
    expect(parseTranscriptMock).toHaveBeenCalledOnce()
    expect(parseTranscriptMock).toHaveBeenCalledWith(
      expect.stringContaining('rate limiting'),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(response.body.tickets).toEqual(sampleDraftTickets)
    expect(response.body.extractedCharacters).toBeGreaterThan(10)
    expect(response.body.usage).toEqual(sampleUsage)
    expect(response.body.pricingEnabled).toBe(true)
  })

  it('bounds the parser to the Vercel function budget', async () => {
    vi.stubEnv('VERCEL', '1')
    const parseTranscriptMock = vi.fn(async () => parsedResult(sampleDraftTickets))
    const app = createApp({ parseTranscript: parseTranscriptMock, jiraClient: mockJiraClient })

    const response = await request(app).post('/api/transcripts/parse').send({
      transcriptText: 'Alice: We must add rate limiting to the login endpoint this sprint.',
    })

    expect(response.status).toBe(200)
    expect(parseTranscriptMock).toHaveBeenCalledWith(
      expect.stringContaining('rate limiting'),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        timeoutMs: VERCEL_PARSER_BUDGET_MS,
        loopDeadlineMs: VERCEL_PARSER_BUDGET_MS,
      }),
    )
  })

  it('POST /api/transcripts/parse omits dollar amounts when DISABLE_PRICING is true', async () => {
    const previous = process.env.DISABLE_PRICING
    process.env.DISABLE_PRICING = 'true'

    try {
      const app = createApp({
        parseTranscript: async () => parsedResult(sampleDraftTickets, sampleUsage),
        jiraClient: mockJiraClient,
      })
      const response = await request(app).post('/api/transcripts/parse').send({
        transcriptText: 'Alice: We must add rate limiting to the login endpoint this sprint.',
      })

      expect(response.status).toBe(200)
      expect(response.body.pricingEnabled).toBe(false)
      expect(response.body.usage).toEqual({
        ...sampleUsage,
        costUsd: null,
      })
    } finally {
      restoreEnv('DISABLE_PRICING', previous)
    }
  })

  it('POST /api/transcripts/parse accepts multipart file uploads', async () => {
    const parseTranscriptMock = vi.fn(async () => parsedResult(sampleDraftTickets))
    const app = createApp({
      parseTranscript: parseTranscriptMock,
      jiraClient: mockJiraClient,
    })

    const response = await request(app)
      .post('/api/transcripts/parse')
      .attach(
        'file',
        Buffer.from('Meeting transcript from attached .txt file', 'utf-8'),
        'meeting.txt',
      )

    expect(response.status).toBe(200)
    expect(response.body.sourceFileName).toBe('meeting.txt')
    expect(response.body.tickets).toHaveLength(1)
  })

  it('does not cancel an in-flight parse while the client stays connected', async () => {
    let capturedSignal: AbortSignal | undefined
    const app = createApp({
      parseTranscript: async (_transcriptText, options) => {
        capturedSignal = options?.signal
        await new Promise((resolve) => setTimeout(resolve, 150))
        if (capturedSignal?.aborted) {
          throw new Error('Parser signal aborted while the client was still connected.')
        }
        return parsedResult(sampleDraftTickets)
      },
      jiraClient: mockJiraClient,
    })

    const server = app.listen(0)
    try {
      const address = server.address()
      if (!address || typeof address === 'string') {
        throw new Error('Test server did not bind to a port.')
      }

      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/transcripts/parse`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            transcriptText: 'Alex: We agreed to add a Redis healthcheck endpoint.',
          }),
        },
      )

      expect(response.status).toBe(200)
      expect(capturedSignal?.aborted).toBe(false)
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    }
  })

  it('POST /api/transcripts/parse uses the deterministic mock when MOCK_EXTERNAL_APIS is true', async () => {
    const previous = process.env.MOCK_EXTERNAL_APIS
    process.env.MOCK_EXTERNAL_APIS = 'true'

    try {
      const app = createApp({ jiraClient: mockJiraClient })
      const response = await request(app).post('/api/transcripts/parse').send({
        transcriptText: 'Sarah: Please implement OAuth2 session refresh for checkout.',
      })

      expect(response.status).toBe(200)
      expect(response.body.tickets).toHaveLength(2)
      expect(response.body.tickets[0].summary).toBe(
        'Implement OAuth2 login session refresh handler',
      )
      expect(response.body.tickets[1].summary).toBe(
        'Fix mobile layout overflow on ticket review cards',
      )
      expect(response.body.usage).toMatchObject({
        model: 'mock',
        costUsd: 0,
        currency: 'USD',
      })
    } finally {
      if (previous === undefined) {
        delete process.env.MOCK_EXTERNAL_APIS
      } else {
        process.env.MOCK_EXTERNAL_APIS = previous
      }
    }
  })

  it('POST /api/transcripts/parse includes cost when the parser fails after a billed turn', async () => {
    const app = createApp({
      parseTranscript: async () => {
        throw new TranscriptParserAgentError(
          'Transcript parser output exceeded the token limit.',
          422,
          undefined,
          sampleUsage,
        )
      },
      jiraClient: mockJiraClient,
    })

    const response = await request(app).post('/api/transcripts/parse').send({
      transcriptText: 'Alex: We agreed to add a Redis healthcheck endpoint.',
    })

    expect(response.status).toBe(422)
    expect(response.body.error).toMatch(/token limit/i)
    expect(response.body.pricingEnabled).toBe(true)
    expect(response.body.usage).toEqual(sampleUsage)
  })

  it('POST /api/transcripts/parse strips cost from parser failures when DISABLE_PRICING is true', async () => {
    const previous = process.env.DISABLE_PRICING
    process.env.DISABLE_PRICING = 'true'

    try {
      const app = createApp({
        parseTranscript: async () => {
          throw new TranscriptParserAgentError(
            'Transcript parser output exceeded the token limit.',
            422,
            undefined,
            sampleUsage,
          )
        },
        jiraClient: mockJiraClient,
      })

      const response = await request(app).post('/api/transcripts/parse').send({
        transcriptText: 'Alex: We agreed to add a Redis healthcheck endpoint.',
      })

      expect(response.status).toBe(422)
      expect(response.body.pricingEnabled).toBe(false)
      expect(response.body.usage).toEqual({
        ...sampleUsage,
        costUsd: null,
      })
    } finally {
      restoreEnv('DISABLE_PRICING', previous)
    }
  })

  it('POST /api/transcripts/parse returns 400 when no transcript or file is supplied', async () => {
      const app = createApp({ jiraClient: mockJiraClient })
    const response = await request(app).post('/api/transcripts/parse').send({})

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/Please provide a meeting transcript/i)
  })

  it('POST /api/tickets/create validates payload and creates Jira tickets via the deterministic BFF service', async () => {
    const createTicketsMock = vi.fn(async () => ({
      created: [
        {
          draftId: 'draft-1',
          jiraKey: 'KAN-101',
          jiraId: '10101',
          summary: 'Add rate limiting to login endpoint',
          selfUrl: 'https://example.atlassian.net/rest/api/3/issue/10101',
          browseUrl: 'https://example.atlassian.net/browse/KAN-101',
        },
      ],
      failed: [],
    }))

    const app = createApp({
      createTickets: createTicketsMock,
      jiraClient: mockJiraClient,
    })

    const response = await request(app)
      .post('/api/tickets/create')
      .send({ tickets: sampleDraftTickets })

    expect(response.status).toBe(200)
    expect(createTicketsMock).toHaveBeenCalledOnce()
    expect(response.body.created).toHaveLength(1)
    expect(response.body.created[0].jiraKey).toBe('KAN-101')
  })

  it('POST /api/tickets/create returns 400 when tickets array is empty', async () => {
      const app = createApp({ jiraClient: mockJiraClient })
    const response = await request(app)
      .post('/api/tickets/create')
      .send({ tickets: [] })

    expect(response.status).toBe(400)
    expect(response.body.error).toMatch(/Invalid ticket creation request/i)
  })
})
