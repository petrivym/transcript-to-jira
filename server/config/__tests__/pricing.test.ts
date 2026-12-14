import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isPricingEnabled, readDisablePricingFlag } from '../pricing.ts'

describe('DISABLE_PRICING', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reads DISABLE_PRICING from an env file, including quoted values', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'pricing-flag-'))
    const envFile = path.join(directory, '.env')
    writeFileSync(
      envFile,
      ['# comment', 'MOCK_EXTERNAL_APIS=false', 'DISABLE_PRICING="true"', ''].join('\n'),
      'utf8',
    )

    expect(readDisablePricingFlag(envFile)).toBe('true')
  })

  it('uses the Vitest env stub instead of the developer .env file', () => {
    vi.stubEnv('DISABLE_PRICING', 'true')
    expect(isPricingEnabled()).toBe(false)

    vi.stubEnv('DISABLE_PRICING', 'false')
    expect(isPricingEnabled()).toBe(true)
  })
})