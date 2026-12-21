import { isTranscriptParserUsage, type TranscriptParserUsage } from '../../../shared/parserUsage'
import { JiraBoardMetadataSchema } from '../../../shared/ticket.schema'
import type {
  CreateTicketsResponse,
  DraftTicket,
  JiraBoardMetadata,
  ParseTranscriptResponse,
} from '../../../shared/ticket.types'
import { FALLBACK_BOARD_METADATA } from '../../../shared/ticket.types'

export interface ParseTranscriptParams {
  readonly transcriptText: string
  readonly file: File | null
}

export class TranscriptRequestError extends Error {
  readonly usage: TranscriptParserUsage | null
  readonly pricingEnabled: boolean

  constructor(
    message: string,
    usage: TranscriptParserUsage | null = null,
    pricingEnabled = true,
  ) {
    super(message)
    this.name = 'TranscriptRequestError'
    this.usage = usage
    this.pricingEnabled = pricingEnabled
  }
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function readErrorMessage(body: unknown): string | null {
  const direct = nonEmptyString(body)
  if (direct) {
    return direct
  }

  if (typeof body !== 'object' || body === null) {
    return null
  }

  const record = body as { error?: unknown; message?: unknown }
  const errorText = nonEmptyString(record.error)
  if (errorText) {
    return errorText
  }

  if (typeof record.error === 'object' && record.error !== null) {
    const nested = nonEmptyString((record.error as { message?: unknown }).message)
    if (nested) {
      return nested
    }
  }

  return nonEmptyString(record.message)
}

function readErrorPayload(body: unknown): {
  readonly message: string | null
  readonly usage: TranscriptParserUsage | null
  readonly pricingEnabled: boolean
} {
  if (typeof body !== 'object' || body === null) {
    return { message: readErrorMessage(body), usage: null, pricingEnabled: true }
  }

  const record = body as { usage?: unknown; pricingEnabled?: unknown }
  return {
    message: readErrorMessage(body),
    usage: isTranscriptParserUsage(record.usage) ? record.usage : null,
    pricingEnabled: record.pricingEnabled !== false,
  }
}

function plainTextError(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.startsWith('<')) {
    return null
  }

  const summary = trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 2)
    .join(' ')

  return summary.slice(0, 400)
}

async function readFailedResponse(
  response: Response,
  fallbackMessage: string,
): Promise<TranscriptRequestError> {
  const fallback = response.statusText || `${fallbackMessage} (HTTP ${response.status})`
  const raw = await response.text()
  if (!raw.trim()) {
    return new TranscriptRequestError(fallback)
  }

  try {
    const payload = readErrorPayload(JSON.parse(raw) as unknown)
    return new TranscriptRequestError(
      payload.message ?? fallback,
      payload.usage,
      payload.pricingEnabled,
    )
  } catch {
    return new TranscriptRequestError(plainTextError(raw) ?? fallback)
  }
}

function isParseTranscriptResponse(
  value: unknown,
): value is Omit<ParseTranscriptResponse, 'pricingEnabled'> & {
  readonly pricingEnabled?: boolean
} {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const record = value as {
    tickets?: unknown
    extractedCharacters?: unknown
    extractedText?: unknown
    usage?: unknown
    pricingEnabled?: unknown
    board?: unknown
  }
  return (
    Array.isArray(record.tickets) &&
    typeof record.extractedCharacters === 'number' &&
    typeof record.extractedText === 'string' &&
    isTranscriptParserUsage(record.usage) &&
    (record.pricingEnabled === undefined || typeof record.pricingEnabled === 'boolean') &&
    (record.board === undefined || JiraBoardMetadataSchema.safeParse(record.board).success)
  )
}

function readBoardMetadata(value: unknown): JiraBoardMetadata {
  const parsed = JiraBoardMetadataSchema.safeParse(value)
  return parsed.success ? parsed.data : FALLBACK_BOARD_METADATA
}

export async function fetchPricingEnabled(signal?: AbortSignal): Promise<boolean | null> {
  try {
    const response = await fetch('/api/health', { signal })
    if (!response.ok) {
      return null
    }

    const body: unknown = await response.json()
    if (typeof body !== 'object' || body === null) {
      return null
    }

    const pricingEnabled = (body as { pricingEnabled?: unknown }).pricingEnabled
    return typeof pricingEnabled === 'boolean' ? pricingEnabled : null
  } catch {
    return null
  }
}

export async function parseTranscriptRequest(
  params: ParseTranscriptParams,
): Promise<ParseTranscriptResponse> {
  const formData = new FormData()
  if (params.transcriptText.trim()) {
    formData.append('transcriptText', params.transcriptText.trim())
  }
  if (params.file) {
    formData.append('file', params.file)
  }

  const response = await fetch('/api/transcripts/parse', {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    throw await readFailedResponse(response, 'Failed to parse meeting transcript')
  }

  const body: unknown = await response.json()
  if (!isParseTranscriptResponse(body)) {
    throw new TranscriptRequestError('Transcript parser returned an unexpected response.')
  }

  return {
    ...body,
    pricingEnabled: body.pricingEnabled !== false,
    board: readBoardMetadata(body.board),
  }
}

export async function createJiraTicketsRequest(
  tickets: readonly DraftTicket[],
): Promise<CreateTicketsResponse> {
  const response = await fetch('/api/tickets/create', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ tickets }),
  })

  if (!response.ok) {
    throw await readFailedResponse(response, 'Failed to create tickets in Jira')
  }

  return (await response.json()) as CreateTicketsResponse
}
