import cors from 'cors'
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express'
import multer from 'multer'
import { CreateTicketsRequestSchema } from '../src/shared/ticket.schema.ts'
import type {
  CreateTicketsResponse,
  DraftTicket,
  ParseTranscriptResponse,
  TranscriptParserResult,
} from '../src/shared/ticket.types.ts'
import { createMockParsedTickets } from './agents/mockTranscriptParser.ts'
import {
  runTranscriptParserAgent,
  TranscriptParserAgentError,
  type TranscriptParserAgentOptions,
} from './agents/transcriptParserAgent.ts'
import {
  DocumentExtractionError,
  MAX_UPLOAD_BYTES,
  resolveTranscriptInput,
  type ExtractTranscriptInput,
  type ExtractedTranscriptResult,
} from './services/documentExtractor.ts'
import { JiraClientError } from './services/jiraClient.ts'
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
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
})

export function createApp(deps: AppDependencies = {}): Express {
  const app = express()
  const extractTranscript = deps.extractTranscript ?? resolveTranscriptInput
  const parseTranscript =
    deps.parseTranscript ??
    (process.env.MOCK_EXTERNAL_APIS === 'true'
      ? async (transcriptText: string) => createMockParsedTickets(transcriptText)
      : runTranscriptParserAgent)
  const createTickets = deps.createTickets ?? createApprovedTickets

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
        // `req` emits `close` once the body is consumed, which is before this
        // handler finishes. Only abort when the response connection drops early.
        if (!res.writableFinished) {
          abortController.abort()
        }
      }
      res.on('close', abortIfClientGone)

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

        const parsed = await parseTranscript(extracted.text, {
          signal: abortController.signal,
        })

        const payload: ParseTranscriptResponse = {
          tickets: parsed.tickets,
          extractedCharacters: extracted.characterCount,
          sourceFileName: extracted.sourceFileName,
          extractedText: extracted.text,
          usage: parsed.usage,
        }

        res.status(200).json(payload)
      } catch (error: unknown) {
        next(error)
      } finally {
        res.off('close', abortIfClientGone)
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

        const result = await createTickets(parsedBody.data.tickets)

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

  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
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
          ...(error.usage ? { usage: error.usage } : {}),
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
      res.status(500).json({ error: fallbackMessage })
    },
  )

  return app
}

const app = createApp()
export default app
