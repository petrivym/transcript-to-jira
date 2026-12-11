import { describe, expect, it } from 'vitest'
import { estimateTurnCostUsd, summarizeParserUsage, type ParserTurnUsage } from '../modelPricing.ts'

function turn(overrides: Partial<ParserTurnUsage> = {}): ParserTurnUsage {
  return {
    model: 'claude-sonnet-5-5',
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWrite5mTokens: 0,
    cacheWrite1hTokens: 0,
    ...overrides,
  }
}

describe('Claude token cost', () => {
  it('prices Sonnet 5.5 input, output, cache read, and cache writes per million tokens', () => {
    expect(estimateTurnCostUsd(turn({ inputTokens: 1_000_000 }))).toBe(2)
    expect(estimateTurnCostUsd(turn({ outputTokens: 1_000_000 }))).toBe(10)
    expect(estimateTurnCostUsd(turn({ cacheReadTokens: 1_000_000 }))).toBe(0.1)
    expect(estimateTurnCostUsd(turn({ cacheWrite5mTokens: 1_000_000 }))).toBe(2.5)
    expect(estimateTurnCostUsd(turn({ cacheWrite1hTokens: 1_000_000 }))).toBe(4)
  })

  it('keeps Sonnet 5 cache-read pricing distinct from Sonnet 5.5', () => {
    expect(
      estimateTurnCostUsd(turn({ model: 'claude-sonnet-5-20261001', cacheReadTokens: 1_000_000 })),
    ).toBe(0.2)
    expect(
      estimateTurnCostUsd(
        turn({ model: 'claude-sonnet-5-5-20261015', cacheReadTokens: 1_000_000 }),
      ),
    ).toBe(0.1)
  })

  it('uses the higher Haiku 5.5 rate only after the prompt exceeds 100,000 tokens', () => {
    expect(estimateTurnCostUsd(turn({ model: 'claude-haiku-5-5', inputTokens: 100_000 }))).toBe(0.01)
    expect(estimateTurnCostUsd(turn({ model: 'claude-haiku-5-5', inputTokens: 100_001 }))).toBe(
      0.0500005,
    )
    expect(
      estimateTurnCostUsd(
        turn({
          model: 'claude-haiku-5-5',
          inputTokens: 90_000,
          cacheReadTokens: 20_000,
        }),
      ),
    ).toBe(0.046)
  })

  it('returns null for an unlisted model and zero when a request billed no tokens', () => {
    expect(estimateTurnCostUsd(turn({ model: 'custom-model', inputTokens: 10 }))).toBeNull()
    expect(
      summarizeParserUsage([
        turn({ model: 'custom-model', inputTokens: 0 }),
        turn({ model: 'custom-model', outputTokens: 0 }),
      ]),
    ).toMatchObject({ costUsd: 0, turns: 2 })
    expect(summarizeParserUsage([turn({ model: 'custom-model', inputTokens: 10 })])).toMatchObject({
      costUsd: null,
      inputTokens: 10,
    })
  })
})
