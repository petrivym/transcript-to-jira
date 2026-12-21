import { describe, expect, it } from 'vitest'
import type { DraftTicket } from '../../../../shared/ticket.types'
import { isTicketDraftDirty, validateTicketEdit } from '../validateTicketEdit'

const ticket: DraftTicket = {
  id: 'draft-1',
  summary: 'Refresh expired OAuth tokens',
  description: 'Keep checkout sessions alive when the access token expires.',
  acceptanceCriteria: ['Silent refresh succeeds'],
  issueType: 'Story',
  priority: 'High',
  sourceQuote: 'Users get logged out mid-checkout.',
  assigneeName: null,
  assignee: null,
}

describe('validateTicketEdit', () => {
  it('accepts a trimmed draft and keeps the original ticket id', () => {
    const result = validateTicketEdit('draft-1', {
      summary: '  Refresh expired OAuth tokens  ',
      description: '  Keep checkout sessions alive when the access token expires.  ',
      acceptanceCriteria: ['  Silent refresh succeeds  '],
      issueType: 'Task',
      priority: 'Low',
      sourceQuote: '  Users get logged out mid-checkout.  ',
      assigneeName: null,
      assignee: null,
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.ticket).toMatchObject({
        id: 'draft-1',
        summary: 'Refresh expired OAuth tokens',
        issueType: 'Task',
        priority: 'Low',
        acceptanceCriteria: ['Silent refresh succeeds'],
        sourceQuote: 'Users get logged out mid-checkout.',
      })
    }
  })

  it('reports field errors for a short summary and a blank criterion', () => {
    const result = validateTicketEdit('draft-1', {
      summary: 'No',
      description: 'Keep checkout sessions alive when the access token expires.',
      acceptanceCriteria: ['   '],
      issueType: 'Story',
      priority: 'High',
      sourceQuote: 'Users get logged out mid-checkout.',
      assigneeName: null,
      assignee: null,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.summary).toMatch(/at least 3 characters/i)
      expect(result.errors.criteria[0]).toMatch(/cannot be empty/i)
    }
  })
})

describe('isTicketDraftDirty', () => {
  it('is clean when every field matches the generated ticket', () => {
    expect(
      isTicketDraftDirty(ticket, {
        summary: ticket.summary,
        description: ticket.description,
        acceptanceCriteria: [...ticket.acceptanceCriteria],
        issueType: ticket.issueType,
        priority: ticket.priority,
        sourceQuote: ticket.sourceQuote,
        assigneeName: ticket.assigneeName,
        assignee: ticket.assignee,
      }),
    ).toBe(false)
  })

  it('is dirty when the summary changes', () => {
    expect(
      isTicketDraftDirty(ticket, {
        summary: 'Updated summary',
        description: ticket.description,
        acceptanceCriteria: [...ticket.acceptanceCriteria],
        issueType: ticket.issueType,
        priority: ticket.priority,
        sourceQuote: ticket.sourceQuote,
        assigneeName: ticket.assigneeName,
        assignee: ticket.assignee,
      }),
    ).toBe(true)
  })
})
