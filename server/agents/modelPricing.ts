import type { TranscriptParserUsage } from '../../src/shared/parserUsage.ts'

/**
 * Published Claude API token rates in USD per million tokens.
 * Source: https://platform.claude.com/docs/en/about-claude/pricing (December 2026).
 * Standard global routing. 5-minute cache writes are 1.25x input; 1-hour writes are 2x.
 * Sonnet 5.5 and Opus 5.5 cache reads are 0.05x input; most other models are 0.1x.
 */
interface TokenRates {
  readonly inputUsdPerMillion: number
  readonly outputUsdPerMillion: number
  readonly cacheReadUsdPerMillion: number
  readonly cacheWrite5mUsdPerMillion: number
  readonly cacheWrite1hUsdPerMillion: number
}

interface ModelPrice {
  readonly idPrefix: string
  readonly rates: TokenRates
  readonly longContext?: TokenRates & { readonly promptTokenThreshold: number }
}

const MODEL_PRICES: readonly ModelPrice[] = [
  {
    idPrefix: 'claude-fable-5-2',
    rates: rates(8, 40, 0.2, 10, 16),
  },
  {
    idPrefix: 'claude-mythos-5-2',
    rates: rates(8, 40, 0.2, 10, 16),
  },
  {
    idPrefix: 'claude-opus-5-5',
    rates: rates(4, 20, 0.2, 5, 8),
  },
  {
    idPrefix: 'claude-sonnet-5-5',
    rates: rates(2, 10, 0.1, 2.5, 4),
  },
  {
    idPrefix: 'claude-haiku-5-5',
    rates: rates(0.1, 0.5, 0.01, 0.125, 0.2),
    longContext: {
      promptTokenThreshold: 100_000,
      ...rates(0.5, 2.5, 0.05, 0.625, 1),
    },
  },
  {
    idPrefix: 'claude-fable-5-1',
    rates: rates(10, 50, 0.25, 12.5, 20),
  },
  {
    idPrefix: 'claude-mythos-5-1',
    rates: rates(10, 50, 0.25, 12.5, 20),
  },
  {
    idPrefix: 'claude-fable-5',
    rates: rates(10, 50, 1, 12.5, 20),
  },
  {
    idPrefix: 'claude-mythos-5',
    rates: rates(10, 50, 1, 12.5, 20),
  },
  {
    idPrefix: 'claude-opus-4-8',
    rates: rates(5, 25, 0.5, 6.25, 10),
  },
  {
    idPrefix: 'claude-opus-4-7',
    rates: rates(5, 25, 0.5, 6.25, 10),
  },
  {
    idPrefix: 'claude-opus-4-6',
    rates: rates(5, 25, 0.5, 6.25, 10),
  },
  {
    idPrefix: 'claude-opus-4-5',
    rates: rates(5, 25, 0.5, 6.25, 10),
  },
  {
    idPrefix: 'claude-opus-4-1',
    rates: rates(15, 75, 1.5, 18.75, 30),
  },
  {
    idPrefix: 'claude-opus-5',
    rates: rates(5, 25, 0.5, 6.25, 10),
  },
  {
    idPrefix: 'claude-opus-4',
    rates: rates(15, 75, 1.5, 18.75, 30),
  },
  {
    idPrefix: 'claude-sonnet-4-6',
    rates: rates(3, 15, 0.3, 3.75, 6),
  },
  {
    idPrefix: 'claude-sonnet-4-5',
    rates: rates(3, 15, 0.3, 3.75, 6),
  },
  {
    idPrefix: 'claude-sonnet-5',
    rates: rates(2, 10, 0.2, 2.5, 4),
  },
  {
    idPrefix: 'claude-sonnet-4',
    rates: rates(3, 15, 0.3, 3.75, 6),
  },
  {
    idPrefix: 'claude-haiku-4-5',
    rates: rates(1, 5, 0.1, 1.25, 2),
  },
]

const PRICES_BY_PREFIX_LENGTH = [...MODEL_PRICES].sort(
  (left, right) => right.idPrefix.length - left.idPrefix.length,
)

export interface ParserTurnUsage {
  readonly model: string
  readonly inputTokens: number
  readonly outputTokens: number
  readonly cacheReadTokens: number
  readonly cacheWrite5mTokens: number
  readonly cacheWrite1hTokens: number
}

function rates(
  inputUsdPerMillion: number,
  outputUsdPerMillion: number,
  cacheReadUsdPerMillion: number,
  cacheWrite5mUsdPerMillion: number,
  cacheWrite1hUsdPerMillion: number,
): TokenRates {
  return {
    inputUsdPerMillion,
    outputUsdPerMillion,
    cacheReadUsdPerMillion,
    cacheWrite5mUsdPerMillion,
    cacheWrite1hUsdPerMillion,
  }
}

export function findModelPrice(model: string): ModelPrice | null {
  const normalized = model.trim().toLowerCase()
  return PRICES_BY_PREFIX_LENGTH.find((price) => normalized.startsWith(price.idPrefix)) ?? null
}

export function estimateTurnCostUsd(turn: ParserTurnUsage): number | null {
  const price = findModelPrice(turn.model)
  if (!price) {
    return null
  }

  const promptTokens =
    turn.inputTokens +
    turn.cacheReadTokens +
    turn.cacheWrite5mTokens +
    turn.cacheWrite1hTokens
  const applied =
    price.longContext && promptTokens > price.longContext.promptTokenThreshold
      ? price.longContext
      : price.rates

  return roundUsd(
    tokenCost(turn.inputTokens, applied.inputUsdPerMillion) +
      tokenCost(turn.outputTokens, applied.outputUsdPerMillion) +
      tokenCost(turn.cacheReadTokens, applied.cacheReadUsdPerMillion) +
      tokenCost(turn.cacheWrite5mTokens, applied.cacheWrite5mUsdPerMillion) +
      tokenCost(turn.cacheWrite1hTokens, applied.cacheWrite1hUsdPerMillion),
  )
}

export function summarizeParserUsage(
  turns: readonly ParserTurnUsage[],
): TranscriptParserUsage {
  let costUsd: number | null = 0
  let inputTokens = 0
  let outputTokens = 0
  let cacheReadTokens = 0
  let cacheWriteTokens = 0

  for (const turn of turns) {
    inputTokens += turn.inputTokens
    outputTokens += turn.outputTokens
    cacheReadTokens += turn.cacheReadTokens
    cacheWriteTokens += turn.cacheWrite5mTokens + turn.cacheWrite1hTokens

    const turnCost = estimateTurnCostUsd(turn)
    if (turnCost === null) {
      costUsd = null
    } else if (costUsd !== null) {
      costUsd += turnCost
    }
  }

  const billedTokens = inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens

  return {
    model: turns.at(-1)?.model ?? '',
    turns: turns.length,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    costUsd: billedTokens === 0 ? 0 : costUsd === null ? null : roundUsd(costUsd),
    currency: 'USD',
  }
}

function tokenCost(tokens: number, usdPerMillion: number): number {
  return (tokens * usdPerMillion) / 1_000_000
}

function roundUsd(amount: number): number {
  return Math.round(amount * 1e8) / 1e8
}
