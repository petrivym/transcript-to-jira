import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EleksUIThemeProvider } from '@eleks-ui/theme'
import type { DraftTicket } from '../../../shared/ticket.types'
import { TicketReviewList } from '../components/TicketReviewList'

const oauthTicket: DraftTicket = {
  id: 'draft-1',
  summary: 'Implement OAuth2 login session refresh handler',
  description: 'Update auth middleware to refresh expired access tokens.',
  acceptanceCriteria: ['Silent token exchange works'],
  issueType: 'Story',
  priority: 'High',
  sourceQuote: 'We need automatic OAuth2 token refresh.',
  assigneeName: null,
  assignee: null,
}

const layoutTicket: DraftTicket = {
  id: 'draft-2',
  summary: 'Fix mobile layout overflow on ticket review cards',
  description: 'Keep ticket actions visible on narrow screens.',
  acceptanceCriteria: ['Reject stays reachable below 444px'],
  issueType: 'Bug',
  priority: 'Medium',
  sourceQuote: 'The review cards overflow on mobile.',
  assigneeName: null,
  assignee: null,
}

const sampleTickets: readonly DraftTicket[] = [oauthTicket]

describe('TicketReviewList component', () => {
  it('renders parsed tickets and triggers Approve All, Reject & Edit Transcript, and Discard & Start Fresh', async () => {
    const user = userEvent.setup()
    const onApproveAll = vi.fn()
    const onRejectAndEdit = vi.fn()
    const onDiscardAll = vi.fn()

    render(
      <EleksUIThemeProvider>
        <TicketReviewList
          tickets={sampleTickets}
          sourceFileName="sprint-notes.txt"
          extractedCharacters={240}
          isCreating={false}
          onApproveAll={onApproveAll}
          onRejectAndEdit={onRejectAndEdit}
          onDiscardAll={onDiscardAll}
          onUpdateTicket={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(
      screen.getByText(/Implement OAuth2 login session refresh handler/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/Silent token exchange works/i)).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: /Approve & Create 1 Ticket\(s\) in Jira/i,
      }),
    )
    expect(onApproveAll).toHaveBeenCalledOnce()
    expect(onApproveAll).toHaveBeenCalledWith(sampleTickets)

    await user.click(
      screen.getByRole('button', { name: /Reject & Edit Transcript/i }),
    )
    expect(onRejectAndEdit).toHaveBeenCalledOnce()

    await user.click(
      screen.getByRole('button', { name: /Discard & Start Fresh/i }),
    )
    expect(onDiscardAll).toHaveBeenCalledOnce()
  })

  it('renders NoResultState when 0 actionable tickets were extracted from the transcript', () => {
    render(
      <EleksUIThemeProvider>
        <TicketReviewList
          tickets={[]}
          isCreating={false}
          onApproveAll={vi.fn()}
          onRejectAndEdit={vi.fn()}
          onDiscardAll={vi.fn()}
          onUpdateTicket={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(screen.getByText(/No results found/i)).toBeInTheDocument()
    expect(
      screen.getByText(
        /No actionable engineering tasks, bugs, or user stories were found/i,
      ),
    ).toBeInTheDocument()
  })

  it('opens an edit dialog, saves a valid ticket, and asks before discarding edits', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    const onUpdateTicket = vi.fn()

    render(
      <EleksUIThemeProvider>
        <TicketReviewList
          tickets={sampleTickets}
          isCreating={false}
          onApproveAll={vi.fn()}
          onRejectAndEdit={vi.fn()}
          onDiscardAll={vi.fn()}
          onUpdateTicket={onUpdateTicket}
        />
      </EleksUIThemeProvider>,
    )

    await user.click(
      screen.getByRole('button', {
        name: /Edit Implement OAuth2 login session refresh handler/i,
      }),
    )

    const dialog = await screen.findByRole('dialog', { name: 'Edit ticket' })
    expect(
      within(dialog).queryByRole('textbox', { name: /Source transcript quote/i }),
    ).not.toBeInTheDocument()
    expect(within(dialog).getByText(/We need automatic OAuth2 token refresh/i)).toBeInTheDocument()
    const summary = within(dialog).getByRole('textbox', { name: /Summary/i })
    await user.clear(summary)
    await user.type(summary, 'No')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(onUpdateTicket).not.toHaveBeenCalled()
    expect(within(dialog).getByText(/at least 3 characters/i)).toBeInTheDocument()

    await user.clear(summary)
    await user.type(summary, 'Refresh OAuth tokens before checkout')
    await user.click(within(dialog).getByRole('combobox', { name: /Priority/i }))
    await user.click(screen.getByRole('option', { name: 'Low' }))
    await user.click(within(dialog).getByRole('button', { name: 'Add criterion' }))
    const addedCriterion = within(dialog).getByRole('textbox', {
      name: /Acceptance criterion 2/i,
    })
    await user.type(addedCriterion, 'Checkout stays signed in after refresh')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(onUpdateTicket).toHaveBeenCalledOnce()
    expect(onUpdateTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'draft-1',
        summary: 'Refresh OAuth tokens before checkout',
        priority: 'Low',
        sourceQuote: 'We need automatic OAuth2 token refresh.',
        acceptanceCriteria: [
          'Silent token exchange works',
          'Checkout stays signed in after refresh',
        ],
      }),
    )

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Edit ticket' })).not.toBeInTheDocument()
    })

    await user.click(
      screen.getByRole('button', {
        name: /Edit Implement OAuth2 login session refresh handler/i,
      }),
    )
    const reopened = await screen.findByRole('dialog', { name: 'Edit ticket' })
    const reopenedSummary = within(reopened).getByRole('textbox', { name: /Summary/i })
    await user.type(reopenedSummary, ' extra')
    await user.click(within(reopened).getByRole('button', { name: 'Cancel' }))
    expect(within(reopened).getByText(/Discard unsaved changes/i)).toBeInTheDocument()
    await user.click(within(reopened).getByRole('button', { name: 'Keep editing' }))
    expect(within(reopened).getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
    await user.click(within(reopened).getByRole('button', { name: 'Cancel' }))
    await user.click(within(reopened).getByRole('button', { name: 'Discard changes' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Edit ticket' })).not.toBeInTheDocument()
    })
    expect(onUpdateTicket).toHaveBeenCalledOnce()
  }, 20_000)

  it('rejects one ticket, keeps it out of approval, and restores it', async () => {
    const user = userEvent.setup()
    const onApproveAll = vi.fn()
    const tickets = [oauthTicket, layoutTicket]

    render(
      <EleksUIThemeProvider>
        <TicketReviewList
          tickets={tickets}
          isCreating={false}
          onApproveAll={onApproveAll}
          onRejectAndEdit={vi.fn()}
          onDiscardAll={vi.fn()}
          onUpdateTicket={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    await user.click(
      screen.getByRole('button', {
        name: /Reject Implement OAuth2 login session refresh handler/i,
      }),
    )

    expect(screen.getByText('Rejected')).toBeInTheDocument()
    expect(
      screen.getByText(/This ticket will not be created in Jira/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/1 rejected/i)).toBeInTheDocument()
    expect(screen.getByText(/1 ready to create/i)).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: /Edit Implement OAuth2 login session refresh handler/i,
      }),
    ).toBeDisabled()

    await user.click(
      screen.getByRole('button', { name: /Approve & Create 1 Ticket\(s\) in Jira/i }),
    )
    expect(onApproveAll).toHaveBeenCalledWith([layoutTicket])

    await user.click(
      screen.getByRole('button', {
        name: /Restore Implement OAuth2 login session refresh handler/i,
      }),
    )

    expect(screen.queryByText('Rejected')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Approve & Create 2 Ticket\(s\) in Jira/i }),
    ).toBeEnabled()

    await user.click(
      screen.getByRole('button', {
        name: /Reject Implement OAuth2 login session refresh handler/i,
      }),
    )
    await user.click(
      screen.getByRole('button', {
        name: /Reject Fix mobile layout overflow on ticket review cards/i,
      }),
    )

    expect(screen.getByRole('alert')).toHaveTextContent(/All tickets rejected/i)
    expect(screen.getByRole('button', { name: /Approve & Create in Jira/i })).toBeDisabled()
    expect(onApproveAll).toHaveBeenCalledOnce()
  })

  it('hides edit and create actions when the submitted list is read-only', () => {
    render(
      <EleksUIThemeProvider>
        <TicketReviewList
          tickets={sampleTickets}
          isCreating={false}
          readOnly
          onApproveAll={vi.fn()}
          onRejectAndEdit={vi.fn()}
          onDiscardAll={vi.fn()}
          onUpdateTicket={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(screen.getByText(/Implement OAuth2 login session refresh handler/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit /i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Approve & Create/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Reject & Edit Transcript/i })).not.toBeInTheDocument()
  })

  it('shows a rejected ticket beside one already created in Jira and creates only the restored ticket', async () => {
    const user = userEvent.setup({
      delay: null,
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    })
    const onApproveAll = vi.fn()
    const onRestoreTicket = vi.fn()

    render(
      <EleksUIThemeProvider>
        <TicketReviewList
          tickets={sampleTickets.concat(layoutTicket)}
          isCreating={false}
          rejectedTicketIds={new Set([layoutTicket.id])}
          createdDraftIds={new Set([oauthTicket.id])}
          createdTicketKeys={new Map([[oauthTicket.id, 'KAN-101']])}
          onRejectTicket={vi.fn()}
          onRestoreTicket={onRestoreTicket}
          onApproveAll={onApproveAll}
          onRejectAndEdit={vi.fn()}
          onDiscardAll={vi.fn()}
          onUpdateTicket={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(screen.getByText('In Jira · KAN-101')).toBeInTheDocument()
    expect(screen.getByText('This ticket is already in Jira.')).toBeInTheDocument()
    expect(screen.getByText('Rejected')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Reject Implement OAuth2/i }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/Rejected tickets were not created/i)

    await user.click(
      screen.getByRole('button', { name: /Restore Fix mobile layout overflow/i }),
    )
    expect(onRestoreTicket).toHaveBeenCalledWith(layoutTicket.id)
    expect(screen.getByRole('button', { name: 'Create restored tickets in Jira' })).toBeDisabled()
    expect(onApproveAll).not.toHaveBeenCalled()
  })
})
