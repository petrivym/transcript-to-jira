import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TRANSCRIPT_MAX_FILE_SIZE_BYTES } from '../../../../shared/constants/transcript';
import { TRANSCRIPT_CHAR_LIMIT } from '../../constants/transcript';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { MeetingWizard } from './MeetingWizard';

const getTranscriptField = () =>
  screen.getByPlaceholderText(/paste your meeting transcript here/i);

const getNextButton = () => screen.getByRole('button', { name: /^next$/i });

const getFileInput = () => {
  const upload = screen.getByTestId('FileUpload');
  const input = upload.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('File input was not found');
  }
  return input;
};

const mockAnalyzeSuccess = () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          transcript: 'Action items from standup',
          source: 'text',
          characterCount: 25,
          analysis: {
            actions: [
              {
                id: 'action-1',
                summary: 'Follow up on standup items',
                description: 'Capture and track standup action items.',
                ownerName: null,
                dueDateText: null,
                priority: null,
                status: 'candidate',
                missingInformation: ['owner'],
                evidence: {
                  quote: 'Action items from standup',
                },
              },
            ],
            decisions: [],
            risks: [],
            openQuestions: [],
          },
          validation: {
            isValid: true,
            errors: [],
            warnings: [],
          },
          usage: {
            model: 'claude-haiku-5-5',
            inputTokens: 10,
            uncachedInputTokens: 10,
            outputTokens: 5,
            cacheCreationInputTokens: 0,
            cacheReadInputTokens: 0,
            totalInputTokens: 10,
            totalTokens: 15,
          },
          cost: {
            amount: 0.001,
            currency: 'USD',
            isEstimated: true,
          },
          modelInfo: {
            preValidation: {
              modelId: 'claude-haiku-5-5',
              status: 'completed',
            },
            analysis: {
              modelId: 'claude-haiku-5-5',
              effort: 'medium',
              status: 'completed',
            },
          },
        },
      }),
    }),
  );
};

describe('MeetingWizard', () => {
  beforeEach(() => {
    mockAnalyzeSuccess();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('toggles theme from the header icon button', async () => {
    const user = userEvent.setup();
    localStorage.clear();
    renderWithProviders(<MeetingWizard />);

    const toggle = screen.getByRole('button', {
      name: /switch to light theme/i,
    });
    await user.click(toggle);

    expect(
      screen.getByRole('button', { name: /switch to dark theme/i }),
    ).toBeInTheDocument();
    expect(localStorage.getItem('eleks-ui-theme')).toBe('light');
  });

  it('shows a fullscreen loader while analyzing the transcript', async () => {
    let resolveFetch!: (value: unknown) => void;
    const pendingFetch = new Promise((resolve) => {
      resolveFetch = resolve;
    });
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(pendingFetch));

    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    await user.type(getTranscriptField(), 'Action items from standup');
    await user.click(getNextButton());

    expect(
      screen.getByLabelText(/analyzing transcript/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/analyzing transcript…/i)).toBeInTheDocument();

    resolveFetch({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          transcript: 'Action items from standup',
          source: 'text',
          characterCount: 25,
          analysis: {
            actions: [
              {
                id: 'action-1',
                summary: 'Follow up on standup items',
                description: 'Capture and track standup action items.',
                ownerName: null,
                dueDateText: null,
                priority: null,
                status: 'candidate',
                missingInformation: ['owner'],
                evidence: {
                  quote: 'Action items from standup',
                },
              },
            ],
            decisions: [],
            risks: [],
            openQuestions: [],
          },
          validation: {
            isValid: true,
            errors: [],
            warnings: [],
          },
          usage: {
            model: 'claude-haiku-5-5',
            inputTokens: 10,
            uncachedInputTokens: 10,
            outputTokens: 5,
            cacheCreationInputTokens: 0,
            cacheReadInputTokens: 0,
            totalInputTokens: 10,
            totalTokens: 15,
          },
          cost: {
            amount: 0.001,
            currency: 'USD',
            isEstimated: true,
          },
          modelInfo: {
            preValidation: {
              modelId: 'claude-haiku-5-5',
              status: 'completed',
            },
            analysis: {
              modelId: 'claude-haiku-5-5',
              effort: 'medium',
              status: 'completed',
            },
          },
        },
      }),
    });

    expect(
      await screen.findByRole('heading', { name: /meeting analysis/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/analyzing transcript/i),
    ).not.toBeInTheDocument();
  });

  it('keeps Next disabled until valid manual transcript is entered', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    expect(getNextButton()).toBeDisabled();

    await user.type(getTranscriptField(), 'Kickoff meeting notes');

    expect(
      screen.getByText(
        new RegExp(`21\\s*/\\s*${TRANSCRIPT_CHAR_LIMIT}\\s*characters`, 'i'),
      ),
    ).toBeInTheDocument();
    expect(getNextButton()).toBeEnabled();
  });

  it('caps manual input at the configured character limit', () => {
    renderWithProviders(<MeetingWizard />);

    const oversized = 'a'.repeat(TRANSCRIPT_CHAR_LIMIT + 25);
    fireEvent.change(getTranscriptField(), {
      target: { value: oversized },
    });

    expect(getTranscriptField()).toHaveValue('a'.repeat(TRANSCRIPT_CHAR_LIMIT));
    expect(
      screen.getByText(
        new RegExp(
          `${TRANSCRIPT_CHAR_LIMIT}\\s*/\\s*${TRANSCRIPT_CHAR_LIMIT}\\s*characters`,
          'i',
        ),
      ),
    ).toBeInTheDocument();
    expect(getNextButton()).toBeEnabled();
  });

  it('navigates to Meeting Analysis after analyze and then to Export', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    await user.type(getTranscriptField(), 'Action items from standup');
    await user.click(getNextButton());

    expect(
      await screen.findByRole('heading', { name: /meeting analysis/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue(/follow up on standup items/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Needs owner/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/due date/i)).toBeInTheDocument();
    expect(screen.getByText(/AI Models/i)).toBeInTheDocument();
    expect(screen.getByText(/Transcript validation/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Claude Haiku 5\.5/i).length).toBeGreaterThan(0);

    await user.click(
      screen.getByRole('button', {
        name: /reject action follow up on standup items/i,
      }),
    );
    expect(screen.getByText(/Rejected items \(1\)/i)).toBeInTheDocument();

    await user.click(getNextButton());

    expect(
      screen.getByText(/Ready to export 0 actions/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^back$/i }));

    expect(
      screen.getByRole('heading', { name: /meeting analysis/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Rejected items \(1\)/i)).toBeInTheDocument();

    await user.click(screen.getByText(/Rejected items \(1\)/i));
    await user.click(
      screen.getByRole('button', {
        name: /restore action follow up on standup items/i,
      }),
    );
    expect(screen.queryByText(/Rejected items/i)).not.toBeInTheDocument();
    expect(
      screen.getByDisplayValue(/follow up on standup items/i),
    ).not.toBeDisabled();
  });

  it('enables Next after a valid .txt upload and disables the textarea', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    const file = new File(['Meeting transcript content'], 'meeting.txt', {
      type: 'text/plain',
    });

    await user.upload(getFileInput(), file);

    expect(await screen.findByText('meeting.txt')).toBeInTheDocument();
    expect(getTranscriptField()).toBeDisabled();
    expect(getNextButton()).toBeEnabled();
  });

  it('shows an error toast for an oversized uploaded file', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    const file = new File(['Meeting transcript content'], 'large.txt', {
      type: 'text/plain',
    });
    Object.defineProperty(file, 'size', {
      value: TRANSCRIPT_MAX_FILE_SIZE_BYTES + 1,
    });

    await user.upload(getFileInput(), file);

    expect(await screen.findByRole('alert')).toHaveTextContent(/maximum size/i);
    expect(getNextButton()).toBeDisabled();
  });

  it('restores manual input after removing an uploaded file', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    await user.type(getTranscriptField(), 'Saved draft text');

    const file = new File(['Uploaded content'], 'notes.txt', {
      type: 'text/plain',
    });
    await user.upload(getFileInput(), file);

    expect(await screen.findByText('notes.txt')).toBeInTheDocument();
    expect(getTranscriptField()).toBeDisabled();

    const upload = screen.getByTestId('FileUpload');
    await user.click(within(upload).getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(getTranscriptField()).toBeEnabled();
    });
    expect(getTranscriptField()).toHaveValue('Saved draft text');
    expect(getNextButton()).toBeEnabled();
  });
});
