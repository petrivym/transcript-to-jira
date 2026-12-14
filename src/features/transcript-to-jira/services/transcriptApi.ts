import { isTranscriptParserUsage, type TranscriptParserUsage } from '../../../shared/parserUsage'
import type {
  CreateTicketsResponse,
  DraftTicket,
  ParseTranscriptResponse,
} from '../../../shared/ticket.types'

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

function readErrorPayload(body: unknown): {
  readonly message: string | null
  readonly usage: TranscriptParserUsage | null
  readonly pricingEnabled: boolean
} {
  if (typeof body !== 'object' || body === null) {
    return { message: null, usage: null, pricingEnabled: true }
  }

  const record = body as { error?: unknown; usage?: unknown; pricingEnabled?: unknown }
  const message =
    typeof record.error === 'string' && record.error.trim().length > 0 ? record.error : null
  const usage = isTranscriptParserUsage(record.usage) ? record.usage : null
  const pricingEnabled = record.pricingEnabled !== false
  return { message, usage, pricingEnabled }
}

async function readFailedResponse(
  response: Response,
  fallbackMessage: string,
): Promise<TranscriptRequestError> {
  try {
    const payload = readErrorPayload(await response.json())
    const message = payload.message ?? (response.statusText || fallbackMessage)
    return new TranscriptRequestError(message, payload.usage, payload.pricingEnabled)
  } catch {
    return new TranscriptRequestError(response.statusText || fallbackMessage)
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
  }
  return (
    Array.isArray(record.tickets) &&
    typeof record.extractedCharacters === 'number' &&
    typeof record.extractedText === 'string' &&
    isTranscriptParserUsage(record.usage) &&
    (record.pricingEnabled === undefined || typeof record.pricingEnabled === 'boolean')
  )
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
