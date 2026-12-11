import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EleksUIThemeProvider } from '@eleks-ui/theme'
import type { DraftTicket } from '../../../shared/ticket.types'
import { TicketReviewList } from '../components/TicketReviewList'

const sampleTickets: readonly DraftTicket[] = [
  {
    id: 'draft-1',
    summary: 'Implement OAuth2 login session refresh handler',
    description: 'Update auth middleware to refresh expired access tokens.',
    acceptanceCriteria: ['Silent token exchange works'],
    issueType: 'Story',
    priority: 'High',
    sourceQuote: 'We need automatic OAuth2 token refresh.',
  },
]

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
})
