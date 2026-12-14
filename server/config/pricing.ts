import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { TranscriptParserUsage } from '../../src/shared/parserUsage.ts'

const ENV_FILE = path.resolve(process.cwd(), '.env')

/**
 * `DISABLE_PRICING=true` hides estimated Claude spend from API clients.
 * The value is read from `.env` on each check so a file edit applies on the
 * next request. Vitest stubs `process.env` instead, so unit tests stay isolated
 * from the developer’s local file.
 */
export function isPricingEnabled(): boolean {
  const fromFile = process.env.VITEST ? undefined : readDisablePricingFlag()
  const raw = fromFile ?? process.env.DISABLE_PRICING ?? ''
  return !isDisabledPricingValue(raw)
}

export function readDisablePricingFlag(envFilePath = ENV_FILE): string | undefined {
  let contents: string
  try {
    contents = readFileSync(envFilePath, 'utf8')
  } catch {
    return undefined
  }

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue
    }

    const separator = trimmed.indexOf('=')
    if (separator === -1) {
      continue
    }

    const key = trimmed.slice(0, separator).trim()
    if (key !== 'DISABLE_PRICING') {
      continue
    }

    return unwrapEnvValue(trimmed.slice(separator + 1).trim())
  }

  return undefined
}

export function isDisabledPricingValue(value: string): boolean {
  return value.trim().toLowerCase() === 'true'
}

export function presentParserUsage(usage: TranscriptParserUsage): TranscriptParserUsage {
  if (isPricingEnabled()) {
    return usage
  }

  return {
    ...usage,
    costUsd: null,
  }
}

function unwrapEnvValue(value: string): string {
  const quoted =
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  return quoted ? value.slice(1, -1) : value
}
