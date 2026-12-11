import { redactSecrets } from './ticketContentSafety.ts'

/**
 * Accept a quote only when it is a contiguous span of the transcript.
 * Secrets are redacted on both sides first, so a repaired quote that
 * replaced a key with [redacted] still matches the original sentence.
 */
export function isSourceQuoteGrounded(quote: string, transcript: string): boolean {
  const normalizedQuote = normalizeForGrounding(quote)
  if (normalizedQuote.length === 0) {
    return false
  }

  return normalizeForGrounding(transcript).includes(normalizedQuote)
}

export function describeUngroundedQuotes(
  tickets: readonly { readonly sourceQuote: string }[],
  transcript: string,
): string | null {
  const failures = tickets.flatMap((ticket, index) => {
    if (isSourceQuoteGrounded(ticket.sourceQuote, transcript)) {
      return []
    }

    return [
      `tickets.${index}.sourceQuote is not a contiguous excerpt of the transcript. Copy a verbatim span and call the tool again.`,
    ]
  })

  return failures.length > 0 ? failures.join('; ') : null
}

function normalizeForGrounding(value: string): string {
  return redactSecrets(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/ +/g, ' ')
}
