import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EleksUIThemeProvider } from '@eleks-ui/theme'
import { TranscriptInputPanel } from '../components/TranscriptInputPanel'

describe('TranscriptInputPanel component', () => {
  it('renders transcript input, updates text, and triggers parse action', async () => {
    const user = userEvent.setup()
    const onTranscriptChange = vi.fn()
    const onParse = vi.fn()

    render(
      <EleksUIThemeProvider>
        <TranscriptInputPanel
          transcriptText="Discussion about fixing OAuth2 refresh tokens"
          attachedFile={null}
          fileError={null}
          canParse
          isParsing={false}
          onTranscriptChange={onTranscriptChange}
          onFileDrop={vi.fn()}
          onRejectFile={vi.fn()}
          onRemoveFile={vi.fn()}
          onParse={onParse}
          onClearAll={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(
      screen.getByRole('heading', { name: /1\. Meeting Transcript Input/i }),
    ).toBeInTheDocument()

    const parseButton = screen.getByRole('button', {
      name: /Parse transcript to tickets/i,
    })
    expect(parseButton).toBeEnabled()

    await user.click(parseButton)
    expect(onParse).toHaveBeenCalledOnce()

    const transcriptField = screen.getByRole('textbox', { name: 'Transcript' })
    await user.type(transcriptField, '!')
    expect(onTranscriptChange).toHaveBeenCalled()
  })

  it('disables Parse button when transcript and file are both empty', () => {
    render(
      <EleksUIThemeProvider>
        <TranscriptInputPanel
          transcriptText=""
          attachedFile={null}
          fileError={null}
          canParse={false}
          isParsing={false}
          onTranscriptChange={vi.fn()}
          onFileDrop={vi.fn()}
          onRejectFile={vi.fn()}
          onRemoveFile={vi.fn()}
          onParse={vi.fn()}
          onClearAll={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(
      screen.getByRole('button', { name: /Parse transcript to tickets/i }),
    ).toBeDisabled()
  })

  it('shows a spinner while the transcript is being analyzed', () => {
    render(
      <EleksUIThemeProvider>
        <TranscriptInputPanel
          transcriptText="Discussion about fixing OAuth2 refresh tokens"
          attachedFile={null}
          fileError={null}
          canParse={false}
          isParsing
          onTranscriptChange={vi.fn()}
          onFileDrop={vi.fn()}
          onRejectFile={vi.fn()}
          onRemoveFile={vi.fn()}
          onParse={vi.fn()}
          onClearAll={vi.fn()}
        />
      </EleksUIThemeProvider>,
    )

    expect(
      screen.getByRole('progressbar', { name: 'Analyzing transcript' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Analyzing your transcript and drafting Jira tickets.',
    )
    expect(
      screen.getByRole('button', { name: /Analyzing transcript/i }),
    ).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Transcript' })).toBeDisabled()
  })
})
