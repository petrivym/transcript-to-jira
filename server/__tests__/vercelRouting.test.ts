import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

describe('vercel.json routing', () => {
  it('rewrites nested /api paths to the Express function URL', () => {
    const config = JSON.parse(
      readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'),
    ) as {
      rewrites: ReadonlyArray<{ source: string; destination: string }>
    }

    expect(config.rewrites.find((rule) => rule.source.startsWith('/api'))).toEqual({
      source: '/api/(.*)',
      destination: '/api',
    })
  })
})
