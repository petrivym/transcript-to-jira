import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EleksUIThemeProvider } from '@eleks-ui/theme'
import { WorkflowStepper } from '../components/WorkflowStepper'

function renderStepper(
  props: Partial<{
    activeStep: number
    furthestStep: number
    navigationLocked: boolean
  }> = {},
) {
  const onSelectStep = vi.fn()
  render(
    <EleksUIThemeProvider>
      <WorkflowStepper
        activeStep={props.activeStep ?? 0}
        furthestStep={props.furthestStep ?? 0}
        navigationLocked={props.navigationLocked ?? false}
        onSelectStep={onSelectStep}
      />
    </EleksUIThemeProvider>,
  )
  return { onSelectStep }
}

describe('WorkflowStepper', () => {
  it('shows the current step and leaves later steps inactive', () => {
    renderStepper()
    const nav = screen.getByRole('navigation', { name: 'Workflow progress' })

    expect(within(nav).queryByRole('button')).not.toBeInTheDocument()
    expect(within(nav).getByText('Input Transcript').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(within(nav).getByText('Review Parsed Tickets').closest('li')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(within(nav).getByText('Created on Jira').closest('li')).toHaveAttribute('aria-disabled', 'true')
  })

  it('opens only reached steps and moves there with the keyboard', async () => {
    const user = userEvent.setup()
    const { onSelectStep } = renderStepper({ activeStep: 2, furthestStep: 2 })
    const nav = screen.getByRole('navigation', { name: 'Workflow progress' })

    expect(
      within(nav).getByRole('button', { name: 'Go back to Input Transcript' }),
    ).toBeInTheDocument()
    expect(
      within(nav).getByRole('button', { name: 'Go back to Review Parsed Tickets' }),
    ).toBeInTheDocument()
    expect(within(nav).queryByRole('button', { name: /Created on Jira/i })).not.toBeInTheDocument()
    expect(within(nav).getByText('Created on Jira').closest('li')).toHaveAttribute('aria-current', 'step')

    await user.tab()
    expect(within(nav).getByRole('button', { name: 'Go back to Input Transcript' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onSelectStep).toHaveBeenCalledWith(0)

    await user.click(within(nav).getByRole('button', { name: 'Go back to Review Parsed Tickets' }))
    expect(onSelectStep).toHaveBeenCalledWith(1)
  })

  it('does not offer navigation while a request is running', () => {
    renderStepper({ activeStep: 1, furthestStep: 1, navigationLocked: true })
    const nav = screen.getByRole('navigation', { name: 'Workflow progress' })

    expect(within(nav).queryByRole('button')).not.toBeInTheDocument()
    expect(within(nav).getByText('Input Transcript')).toBeInTheDocument()
  })
})
