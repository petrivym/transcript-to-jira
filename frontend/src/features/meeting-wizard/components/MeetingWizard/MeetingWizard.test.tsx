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
    vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.includes('/api/integrations/jira/test-connection')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            connected: true,
            user: { displayName: 'Jira User' },
          }),
        };
      }

      if (url.includes('/issue-types')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            issueTypes: [
              { id: '10043', name: 'Task', description: 'Task', subtask: false },
              { id: '10042', name: 'Bug', description: 'Bug', subtask: false },
            ],
          }),
        };
      }

      if (url.includes('/api/integrations/jira/boards/12/projects')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            projects: [
              { id: '10033', key: 'TJT', name: 'Transcript to Jira Test' },
            ],
          }),
        };
      }

      if (url.includes('/api/integrations/jira/boards')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            boards: [
              {
                id: '12',
                name: 'TJT board',
                type: 'simple',
                project: {
                  id: '10033',
                  key: 'TJT',
                  name: 'Transcript to Jira Test',
                },
              },
            ],
          }),
        };
      }

      if (url.includes('/api/integrations/jira/projects')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            projects: [
              { id: '10001', key: 'TJT', name: 'Transcript to Jira Test' },
            ],
          }),
        };
      }

      return {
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
              acceptanceCriteria: [],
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
      };
    }),
  );
};

describe('MeetingWizard', () => {
  beforeEach(() => {
    mockAnalyzeSuccess();
  });

  afterEach(() => {
    // Vitest 3.x exposes unstubAllGlobals only (no unstubGlobal).
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('toggles theme from the header icon button', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    renderWithProviders(<MeetingWizard />);

    const toggle = screen.getByRole('button', {
      name: /switch to light theme/i,
    });
    await user.click(toggle);

    expect(
      screen.getByRole('button', { name: /switch to dark theme/i }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem('eleks-ui-theme')).toBe('light');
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
              acceptanceCriteria: [],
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
  }, 20_000);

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

  it(
    'navigates to Meeting Analysis after analyze and then to Export',
    async () => {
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
      expect(getNextButton()).toBeEnabled();

      const summaryField = screen.getByDisplayValue(
        /follow up on standup items/i,
      );
      await user.clear(summaryField);
      expect(await screen.findByText(/summary is required/i)).toBeInTheDocument();
      expect(getNextButton()).toBeDisabled();

      await user.type(summaryField, 'Follow up on standup items');
      expect(screen.queryByText(/summary is required/i)).not.toBeInTheDocument();
      expect(getNextButton()).toBeEnabled();

      await user.click(
        screen.getByRole('button', {
          name: /reject action follow up on standup items/i,
        }),
      );
      expect(
        screen.getByDisplayValue(/follow up on standup items/i),
      ).toBeDisabled();
      expect(screen.queryByText(/Rejected items/i)).not.toBeInTheDocument();

      await user.click(getNextButton());
      expect(
        screen.getByRole('dialog', { name: /move to deploy stage/i }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /continue/i }));

      expect(
        await screen.findByRole('heading', { name: /create jira issues/i }),
      ).toBeInTheDocument();
      expect(screen.getByText(/no issues to create\./i)).toBeInTheDocument();
      await waitFor(() => {
        expect(
          screen.queryByRole('dialog', { name: /move to deploy stage/i }),
        ).not.toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /^back$/i }));

      expect(
        screen.getByRole('heading', { name: /meeting analysis/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByDisplayValue(/follow up on standup items/i),
      ).toBeDisabled();

      await user.click(
        screen.getByRole('button', {
          name: /restore action follow up on standup items/i,
        }),
      );
      expect(
        screen.getByDisplayValue(/follow up on standup items/i),
      ).not.toBeDisabled();
    },
    20_000,
  );

  it(
    'retains per-action Issue Type selections when navigating back and forward between steps',
    async () => {
      const user = userEvent.setup();
      renderWithProviders(<MeetingWizard />);

      await user.type(getTranscriptField(), 'Action items from standup');
      await user.click(getNextButton());

      expect(
        await screen.findByRole('heading', { name: /meeting analysis/i }),
      ).toBeInTheDocument();

      await user.click(getNextButton());
      await user.click(screen.getByRole('button', { name: /continue/i }));

      const boardSelect = await screen.findByRole('combobox', {
        name: /jira board/i,
      });
      await user.click(boardSelect);
      await user.click(await screen.findByRole('option', { name: 'TJT board' }));

      const issueTypeSelect = await screen.findByRole('combobox', {
        name: /issue type for follow up on standup items/i,
      });
      await waitFor(() => {
        expect(issueTypeSelect).toHaveTextContent('Task');
      });

      await user.click(issueTypeSelect);
      await user.click(await screen.findByRole('option', { name: 'Bug' }));
      expect(issueTypeSelect).toHaveTextContent('Bug');

      await user.click(screen.getByRole('button', { name: /^back$/i }));
      expect(
        await screen.findByRole('heading', { name: /meeting analysis/i }),
      ).toBeInTheDocument();

      await user.click(getNextButton());
      await user.click(screen.getByRole('button', { name: /continue/i }));

      const restoredBoard = await screen.findByRole('combobox', {
        name: /jira board/i,
      });
      await waitFor(() => {
        expect(restoredBoard).toHaveTextContent('TJT board');
      });

      const restoredSelect = await screen.findByRole('combobox', {
        name: /issue type for follow up on standup items/i,
      });
      await waitFor(() => {
        expect(restoredSelect).toHaveTextContent('Bug');
      });
    },
    20_000,
  );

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

  it('asks before replacing typed text with a file and clears the text on Yes', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    await user.type(getTranscriptField(), 'Saved draft text');

    const file = new File(['Uploaded content'], 'notes.txt', {
      type: 'text/plain',
    });
    await user.upload(getFileInput(), file);

    const dialog = await screen.findByRole('dialog', {
      name: /replace the text with a file/i,
    });
    await user.click(within(dialog).getByRole('button', { name: 'Yes' }));

    expect(await screen.findByText('notes.txt')).toBeInTheDocument();
    expect(getTranscriptField()).toBeDisabled();
    expect(getTranscriptField()).toHaveValue('');

    const upload = screen.getByTestId('FileUpload');
    await user.click(within(upload).getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(getTranscriptField()).toBeEnabled();
    });
    expect(getTranscriptField()).toHaveValue('');
    expect(getNextButton()).toBeDisabled();
  });
});
