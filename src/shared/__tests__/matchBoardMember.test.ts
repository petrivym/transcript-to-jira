import { describe, expect, it } from 'vitest'
import {
  matchBoardMember,
  resolveIssueTypeForBoard,
  resolveTicketAssignee,
} from '../matchBoardMember'
import type { JiraBoardMember } from '../ticket.types'

const members: readonly JiraBoardMember[] = [
  { accountId: 'acc-alex', displayName: 'Alex Rivera' },
  { accountId: 'acc-maya', displayName: 'Maya Chen' },
  { accountId: 'acc-sarah', displayName: 'Sarah Patel' },
]

describe('matchBoardMember', () => {
  it('matches a unique first name from the transcript', () => {
    expect(matchBoardMember('Alex', members)).toEqual({
      accountId: 'acc-alex',
      displayName: 'Alex Rivera',
    })
  })

  it('matches a full display name regardless of case', () => {
    expect(matchBoardMember('maya chen', members)?.accountId).toBe('acc-maya')
  })

  it('returns null when the spoken name is missing or ambiguous', () => {
    expect(matchBoardMember(null, members)).toBeNull()
    expect(
      matchBoardMember('Alex', [
        ...members,
        { accountId: 'acc-alex-2', displayName: 'Alex Kim' },
      ]),
    ).toBeNull()
  })
})

describe('resolveTicketAssignee', () => {
  it('keeps a reviewer-selected board member', () => {
    expect(
      resolveTicketAssignee(
        {
          assignee: { accountId: 'acc-sarah', displayName: 'Sarah Patel' },
          assigneeName: 'Alex',
          sourceQuote: 'Alex will implement the handler.',
        },
        members,
      )?.accountId,
    ).toBe('acc-sarah')
  })

  it('assigns from a unique name in the source quote when nobody was selected', () => {
    expect(
      resolveTicketAssignee(
        {
          assignee: null,
          assigneeName: null,
          sourceQuote: 'Maya (Frontend): I will fix mobile layout overflow.',
        },
        members,
      )?.displayName,
    ).toBe('Maya Chen')
  })

  it('leaves the ticket unassigned when no board member is named', () => {
    expect(
      resolveTicketAssignee(
        {
          assignee: null,
          assigneeName: null,
          sourceQuote: 'We must add rate limiting to the login endpoint this sprint.',
        },
        members,
      ),
    ).toBeNull()
  })

  it('assigns the speaker who committed to the quoted work', () => {
    expect(
      resolveTicketAssignee(
        {
          assignee: null,
          assigneeName: null,
          sourceQuote: 'Please add a Redis healthcheck endpoint this sprint.',
        },
        members,
        'Alex Rivera: Please add a Redis healthcheck endpoint this sprint.',
      )?.displayName,
    ).toBe('Alex Rivera')
  })

  it('does not inherit the previous speaker for a later unowned line', () => {
    expect(
      resolveTicketAssignee(
        {
          assignee: null,
          assigneeName: null,
          sourceQuote: 'We also need to update the README, nobody owns that yet.',
        },
        members,
        'Maya Chen: I will fix the login page overflow on mobile.\nWe also need to update the README, nobody owns that yet.',
      ),
    ).toBeNull()
  })
})

describe('resolveIssueTypeForBoard', () => {
  it('keeps a type that exists on the board', () => {
    expect(resolveIssueTypeForBoard('Bug', ['Story', 'Bug'])).toBe('Bug')
  })

  it('maps a missing type onto a type the board actually has', () => {
    expect(resolveIssueTypeForBoard('Task', ['Story'])).toBe('Story')
  })
})
