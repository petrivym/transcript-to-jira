import type { DraftTicket, JiraBoardMember, TicketAssignee } from './ticket.types.ts'

function normalizePersonName(value: string): string {
  return value
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function nameTokens(value: string): readonly string[] {
  return normalizePersonName(value)
    .split(' ')
    .filter((token) => token.length > 0)
}

function uniqueMatch(
  members: readonly JiraBoardMember[],
  predicate: (member: JiraBoardMember) => boolean,
): JiraBoardMember | null {
  const matches = members.filter(predicate)
  return matches.length === 1 ? (matches[0] ?? null) : null
}

function memberMatchesMention(member: JiraBoardMember, mentionedName: string): boolean {
  const mentioned = normalizePersonName(mentionedName)
  if (!mentioned) {
    return false
  }

  const displayName = normalizePersonName(member.displayName)
  if (!displayName) {
    return false
  }

  if (displayName === mentioned) {
    return true
  }

  const mentionedTokens = nameTokens(mentionedName)
  const memberTokens = nameTokens(member.displayName)
  if (mentionedTokens.length === 0 || memberTokens.length === 0) {
    return false
  }

  if (mentionedTokens.length === 1) {
    const token = mentionedTokens[0]
    return Boolean(token && token.length >= 2 && memberTokens.includes(token))
  }

  return mentionedTokens.every((token) => memberTokens.includes(token))
}

/**
 * Match a spoken name to exactly one board member.
 * Ambiguous first names stay unmatched so the ticket is created unassigned.
 */
export function matchBoardMember(
  mentionedName: string | null | undefined,
  members: readonly JiraBoardMember[],
): TicketAssignee | null {
  if (!mentionedName?.trim() || members.length === 0) {
    return null
  }

  const exact = uniqueMatch(
    members,
    (member) => normalizePersonName(member.displayName) === normalizePersonName(mentionedName),
  )
  if (exact) {
    return { accountId: exact.accountId, displayName: exact.displayName }
  }

  const partial = uniqueMatch(members, (member) => memberMatchesMention(member, mentionedName))
  if (!partial) {
    return null
  }

  return { accountId: partial.accountId, displayName: partial.displayName }
}

function membersMentionedInText(
  text: string,
  members: readonly JiraBoardMember[],
): readonly JiraBoardMember[] {
  const haystack = ` ${normalizePersonName(text)} `
  if (haystack.trim().length === 0) {
    return []
  }

  const firstNameCounts = new Map<string, number>()
  for (const member of members) {
    const firstName = nameTokens(member.displayName)[0]
    if (!firstName) {
      continue
    }
    firstNameCounts.set(firstName, (firstNameCounts.get(firstName) ?? 0) + 1)
  }

  return members.filter((member) => {
    const displayName = normalizePersonName(member.displayName)
    if (displayName && haystack.includes(` ${displayName} `)) {
      return true
    }

    const tokens = nameTokens(member.displayName)
    const firstName = tokens[0]
    if (!firstName || firstName.length < 2) {
      return false
    }
    if ((firstNameCounts.get(firstName) ?? 0) !== 1) {
      return false
    }
    return haystack.includes(` ${firstName} `)
  })
}

export function speakerNameNearQuote(transcript: string, quote: string): string | null {
  const trimmedQuote = quote.trim()
  if (!transcript.trim() || !trimmedQuote) {
    return null
  }

  const index = transcript.toLowerCase().indexOf(trimmedQuote.toLowerCase())
  if (index < 0) {
    return null
  }

  const lineStart = transcript.lastIndexOf('\n', index) + 1
  const lineEnd = transcript.indexOf('\n', index)
  const line = transcript.slice(lineStart, lineEnd === -1 ? transcript.length : lineEnd)
  const speakerMatch = line.match(/^\s*([^:\n]{2,80}?)\s*(?:\([^)]*\))?\s*:/)
  return speakerMatch?.[1]?.trim() || null
}

export function resolveTicketAssignee(
  ticket: Pick<DraftTicket, 'assignee' | 'assigneeName' | 'sourceQuote'>,
  members: readonly JiraBoardMember[],
  transcriptText?: string,
): TicketAssignee | null {
  if (ticket.assignee?.accountId) {
    const selected = members.find((member) => member.accountId === ticket.assignee?.accountId)
    if (selected) {
      return { accountId: selected.accountId, displayName: selected.displayName }
    }
  }

  const named = matchBoardMember(ticket.assigneeName, members)
  if (named) {
    return named
  }

  const mentioned = membersMentionedInText(ticket.sourceQuote, members)
  if (mentioned.length === 1) {
    const member = mentioned[0]
    return member ? { accountId: member.accountId, displayName: member.displayName } : null
  }

  if (transcriptText) {
    return matchBoardMember(speakerNameNearQuote(transcriptText, ticket.sourceQuote), members)
  }

  return null
}

export function resolveIssueTypeForBoard(
  requestedName: string,
  availableIssueTypes: readonly string[],
): string {
  const exact = availableIssueTypes.find(
    (type) => type.localeCompare(requestedName, undefined, { sensitivity: 'accent' }) === 0,
  )
  if (exact) {
    return exact
  }

  const preferredFallback = ['Task', 'Story', 'Bug']
    .map((candidate) =>
      availableIssueTypes.find(
        (type) => type.localeCompare(candidate, undefined, { sensitivity: 'accent' }) === 0,
      ),
    )
    .find((type) => type !== undefined)

  return preferredFallback ?? availableIssueTypes[0] ?? requestedName
}
