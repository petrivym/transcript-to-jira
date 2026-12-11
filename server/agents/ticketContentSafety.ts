const SECRET_PATTERNS: readonly RegExp[] = [
  /\bsk-ant-[A-Za-z0-9_-]{10,}/gi,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bghp_[A-Za-z0-9]{20,}/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}/g,
  /\bBearer\s+[A-Za-z0-9._~+/-]{10,}/g,
  /\b(?:api[_-]?key|access[_-]?token|password|secret)\s*[:=]\s*\S+/gi,
]

export interface CredentialScanTicket {
  readonly id: string
  readonly summary: string
  readonly description: string
  readonly acceptanceCriteria: readonly string[]
  readonly sourceQuote: string
}

/** Replace credential-shaped text with [redacted]. A fresh regex avoids shared lastIndex state. */
export function redactSecrets(value: string): string {
  return SECRET_PATTERNS.reduce(
    (current, pattern) => current.replace(new RegExp(pattern.source, pattern.flags), '[redacted]'),
    value,
  )
}

export function containsCredential(value: string): boolean {
  return redactSecrets(value) !== value
}

export function describeCredentialLeaks(
  tickets: readonly CredentialScanTicket[],
): string | null {
  const failures = tickets.flatMap((ticket, index) => {
    const fields = [
      ticket.id,
      ticket.summary,
      ticket.description,
      ticket.sourceQuote,
      ...ticket.acceptanceCriteria,
    ]
    if (!fields.some((field) => containsCredential(field))) {
      return []
    }

    return [
      `tickets.${index} contains credential-like text. Replace passwords, API keys, tokens, and session cookies with [redacted].`,
    ]
  })

  return failures.length > 0 ? failures.join('; ') : null
}
