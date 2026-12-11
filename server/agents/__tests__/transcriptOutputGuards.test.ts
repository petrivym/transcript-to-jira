import { describe, expect, it } from 'vitest'
import {
  describeUngroundedQuotes,
  isSourceQuoteGrounded,
} from '../sourceQuoteGrounding.ts'
import {
  containsCredential,
  describeCredentialLeaks,
  redactSecrets,
} from '../ticketContentSafety.ts'

const TRANSCRIPT =
  'Dan: We need to verify HMAC signatures. Alice: The billing portal launch is rejected.'

describe('source quote grounding', () => {
  it('accepts a contiguous excerpt and ignores case and punctuation', () => {
    expect(
      isSourceQuoteGrounded('we need to verify HMAC signatures', TRANSCRIPT),
    ).toBe(true)
  })

  it('rejects a quote that only reuses words from different sentences', () => {
    const quote = 'Verify the billing portal launch'
    expect(isSourceQuoteGrounded(quote, TRANSCRIPT)).toBe(false)
    expect(describeUngroundedQuotes([{ sourceQuote: quote }], TRANSCRIPT)).toBe(
      'tickets.0.sourceQuote is not a contiguous excerpt of the transcript. Copy a verbatim span and call the tool again.',
    )
  })

  it('accepts a short verbatim quote', () => {
    expect(isSourceQuoteGrounded('Do it', 'Please do it before Friday.')).toBe(true)
  })

  it('treats [redacted] as the secret span it replaced', () => {
    const transcript = 'Dan: Rotate the key sk-ant-api03-abcdefghij12345 before Friday.'
    expect(
      isSourceQuoteGrounded('Dan: Rotate the key [redacted] before Friday.', transcript),
    ).toBe(true)
  })
})

describe('ticket credential scan', () => {
  it('redacts provider keys, assigned secrets, and bearer tokens', () => {
    expect(redactSecrets('rotate sk-ant-api03-abcdefghij12345 now')).toBe(
      'rotate [redacted] now',
    )
    expect(containsCredential('password=sup3rsecret')).toBe(true)
    expect(containsCredential('Authorization Bearer abcdefghijklmnop')).toBe(true)
    expect(containsCredential('Add a password reset flow for expired sessions.')).toBe(
      false,
    )
  })

  it('names the ticket index without copying the credential', () => {
    const secret = 'sk-ant-api03-abcdefghij12345'
    const message = describeCredentialLeaks([
      {
        id: 'draft-1',
        summary: 'Rotate the webhook key',
        description: `The current key is ${secret} and must be rotated.`,
        acceptanceCriteria: [],
        sourceQuote: 'Rotate the webhook key.',
      },
    ])

    expect(message).toContain('tickets.0')
    expect(message).not.toContain(secret)
  })
})
