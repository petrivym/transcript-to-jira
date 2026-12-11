export interface TranscriptParserUsage {
  readonly model: string
  readonly turns: number
  readonly inputTokens: number
  readonly outputTokens: number
  readonly cacheReadTokens: number
  readonly cacheWriteTokens: number
  /** Null when the model has no published rate in the server price table. */
  readonly costUsd: number | null
  readonly currency: 'USD'
}

export function emptyParserUsage(model: string): TranscriptParserUsage {
  return {
    model,
    turns: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    costUsd: 0,
    currency: 'USD',
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isTranscriptParserUsage(value: unknown): value is TranscriptParserUsage {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.model === 'string' &&
    typeof value.turns === 'number' &&
    typeof value.inputTokens === 'number' &&
    typeof value.outputTokens === 'number' &&
    typeof value.cacheReadTokens === 'number' &&
    typeof value.cacheWriteTokens === 'number' &&
    (typeof value.costUsd === 'number' || value.costUsd === null) &&
    value.currency === 'USD'
  )
}
