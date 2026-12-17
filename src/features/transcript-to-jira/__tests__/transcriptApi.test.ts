import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseTranscriptRequest } from '../services/transcriptApi'

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('parseTranscriptRequest errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows a string error from the Express API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: 'ANTHROPIC_API_KEY is not configured on the server.' }, 500),
      ),
    )

    await expect(
      parseTranscriptRequest({ transcriptText: 'A meeting transcript.', file: null }),
    ).rejects.toThrow('ANTHROPIC_API_KEY is not configured on the server.')
  })

  it('shows a nested Vercel platform error instead of the generic fallback', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'The page could not be found',
            },
          },
          404,
        ),
      ),
    )

    await expect(
      parseTranscriptRequest({ transcriptText: 'A meeting transcript.', file: null }),
    ).rejects.toThrow('The page could not be found')
  })

  it('includes the HTTP status when the failure body is an HTML page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('<!DOCTYPE html><html><body>Not Found</body></html>', {
            status: 404,
            statusText: '',
          }),
      ),
    )

    await expect(
      parseTranscriptRequest({ transcriptText: 'A meeting transcript.', file: null }),
    ).rejects.toThrow('Failed to parse meeting transcript (HTTP 404)')
  })
})
