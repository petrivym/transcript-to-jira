import cors from 'cors'
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express'
import multer from 'multer'
import { applyBoardContextToTickets } from '../src/shared/applyBoardContext.ts'
import { CreateTicketsRequestSchema } from '../src/shared/ticket.schema.ts'
import type {
  CreateTicketsResponse,
  DraftTicket,
  JiraBoardMetadata,
  ParseTranscriptResponse,
  TranscriptParserResult,
} from '../src/shared/ticket.types.ts'
import { FALLBACK_BOARD_METADATA } from '../src/shared/ticket.types.ts'
import { createMockParsedTickets } from './agents/mockTranscriptParser.ts'
import {
  runTranscriptParserAgent,
  TranscriptParserAgentError,
  type TranscriptParserAgentOptions,
} from './agents/transcriptParserAgent.ts'
import { isPricingEnabled, presentParserUsage } from './config/pricing.ts'
import {
  DocumentExtractionError,
  MAX_UPLOAD_BYTES,
  resolveTranscriptInput,
  type ExtractTranscriptInput,
  type ExtractedTranscriptResult,
} from './services/documentExtractor.ts'
import {
  JiraClientError,
  tryResolveJiraClient,
  type JiraServiceClient,
} from './services/jiraClient.ts'
import {
  createApprovedTickets,
  JiraTicketCreatorError,
} from './services/jiraTicketCreator.ts'

export interface AppDependencies {
  readonly extractTranscript?: (
    input: ExtractTranscriptInput,
  ) => Promise<ExtractedTranscriptResult>
  readonly parseTranscript?: (
    transcriptText: string,
    options?: TranscriptParserAgentOptions,
  ) => Promise<TranscriptParserResult>
  readonly createTickets?: (
    tickets: readonly DraftTicket[],
  ) => Promise<CreateTicketsResponse>
  readonly jiraClient?: JiraServiceClient
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
})

/**
 * Stay inside `vercel.json` `maxDuration` (60s) so a slow Claude call can still
 * return JSON. The platform kills the function with a non-JSON body once that
 * limit is hit, and the UI then only has a generic failure message.
 */
export const VERCEL_PARSER_BUDGET_MS = 45_000

function parserRuntimeOptions(signal: AbortSignal): TranscriptParserAgentOptions {
  if (process.env.VERCEL !== '1') {
    return { signal }
  }

  return {
    signal,
    timeoutMs: VERCEL_PARSER_BUDGET_MS,
    loopDeadlineMs: VERCEL_PARSER_BUDGET_MS,
  }
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express()
  const extractTranscript = deps.extractTranscript ?? resolveTranscriptInput
  const parseTranscript =
    deps.parseTranscript ??
    (process.env.MOCK_EXTERNAL_APIS === 'true'
      ? async (transcriptText: string, options?: TranscriptParserAgentOptions) =>
          createMockParsedTickets(transcriptText, options?.board)
      : runTranscriptParserAgent)
  const createTickets = deps.createTickets ?? createApprovedTickets
  const jiraClient = deps.jiraClient ?? tryResolveJiraClient()

  app.use(cors())
  app.use(express.json({ limit: '2mb' }))
  app.use(express.urlencoded({ extended: true }))

  app.get('/api/health', (_req: Request, res: Response) => {
    const isMockMode = process.env.MOCK_EXTERNAL_APIS === 'true'
    const hasAnthropicKey = Boolean(process.env.ANTHROPIC_API_KEY) || isMockMode
    const hasJiraConfig =
      Boolean(
        process.env.JIRA_BASE_URL &&
          process.env.JIRA_USER_EMAIL &&
          process.env.JIRA_API_TOKEN &&
          process.env.JIRA_PROJECT_KEY,
      ) || isMockMode

    res.status(200).json({
      status: 'ok',
      mockMode: isMockMode,
      pricingEnabled: isPricingEnabled(),
      services: {
        claudeConfigured: hasAnthropicKey,
        jiraConfigured: hasJiraConfig,
      },
    })
  })

  app.post(
    '/api/transcripts/parse',
    upload.single('file'),
    async (req: Request, res: Response, next: NextFunction) => {
      const abortController = new AbortController()
      const abortIfClientGone = () => {
        // `req` emits `close` after the body is read, and Vercel can emit
        // `res` `close` before the handler finishes. `aborted` is the client
        // disconnect. Aborting on the other events cancels a live parse and
        // can crash the invocation while writing the response.
        if (!res.writableFinished) {
          abortController.abort()
        }
      }
      req.on('aborted', abortIfClientGone)

      try {
        const transcriptText =
          typeof req.body?.transcriptText === 'string'
            ? req.body.transcriptText
            : undefined

        const extracted = await extractTranscript({
          transcriptText,
          file: req.file
            ? {
                originalname: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size,
                buffer: req.file.buffer,
              }
            : undefined,
        })

        const board = await loadBoardMetadata(jiraClient)
        const parsed = await parseTranscript(extracted.text, {
          ...parserRuntimeOptions(abortController.signal),
          board,
        })

        const payload: ParseTranscriptResponse = {
          tickets: applyBoardContextToTickets(parsed.tickets, board, extracted.text),
          extractedCharacters: extracted.characterCount,
          sourceFileName: extracted.sourceFileName,
          extractedText: extracted.text,
          usage: presentParserUsage(parsed.usage),
          pricingEnabled: isPricingEnabled(),
          board,
        }

        res.status(200).json(payload)
      } catch (error: unknown) {
        next(error)
      } finally {
        req.off('aborted', abortIfClientGone)
      }
    },
  )

  app.post(
    '/api/tickets/create',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const parsedBody = CreateTicketsRequestSchema.safeParse(req.body)
        if (!parsedBody.success) {
          const message = parsedBody.error.issues
            .map((issue) => `${issue.path.join('.') || 'tickets'}: ${issue.message}`)
            .join('; ')
          res.status(400).json({
            error: `Invalid ticket creation request: ${message}`,
          })
          return
        }

        const board = await loadBoardMetadata(jiraClient)
        const tickets = applyBoardContextToTickets(
          parsedBody.data.tickets.map((ticket) => ({
            ...ticket,
            assigneeName: ticket.assigneeName ?? null,
            assignee: ticket.assignee ?? null,
          })),
          board,
        )
        const result = await createTickets(tickets)

        if (result.created.length === 0 && result.failed.length > 0) {
          res.status(502).json({
            error: `Failed to create tickets in Jira: ${result.failed.map((f) => f.error).join('; ')}`,
            ...result,
          })
          return
        }

        res.status(200).json(result)
      } catch (error: unknown) {
        next(error)
      }
    },
  )

  app.get('/api/jira/board', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const board = await loadBoardMetadata(jiraClient)
      res.status(200).json(board)
    } catch (error: unknown) {
      next(error)
    }
  })

  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (res.writableEnded) {
        return
      }

      if (error instanceof multer.MulterError) {
        const statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
        const message =
          error.code === 'LIMIT_FILE_SIZE'
            ? 'Attached file exceeds the maximum allowed size of 10 MB.'
            : `File upload error: ${error.message}`
        res.status(statusCode).json({ error: message })
        return
      }

      if (error instanceof TranscriptParserAgentError) {
        res.status(error.statusCode).json({
          error: error.message,
          pricingEnabled: isPricingEnabled(),
          ...(error.usage ? { usage: presentParserUsage(error.usage) } : {}),
        })
        return
      }

      if (
        error instanceof DocumentExtractionError ||
        error instanceof JiraTicketCreatorError ||
        error instanceof JiraClientError
      ) {
        res.status(error.statusCode).json({ error: error.message })
        return
      }

      const fallbackMessage =
        error instanceof Error ? error.message : 'Unexpected server error'
      console.error(
        JSON.stringify({
          event: 'api.unhandled_error',
          name: error instanceof Error ? error.name : 'UnknownError',
          message: fallbackMessage,
        }),
      )
      res.status(500).json({ error: fallbackMessage })
    },
  )

  return app
}

async function loadBoardMetadata(
  jiraClient: JiraServiceClient | null,
): Promise<JiraBoardMetadata> {
  if (!jiraClient) {
    return FALLBACK_BOARD_METADATA
  }
  return jiraClient.getBoardMetadata()
}

const app = createApp()
export default app
