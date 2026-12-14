import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import type { MeetingAnalysisDraft } from '../../types/meetingDraft';
import { ReviewMeetingStep } from './ReviewMeetingStep';

const buildDraft = (): MeetingAnalysisDraft => ({
  actions: [
    {
      id: 'action-1',
      summary: 'Investigate retries',
      description: 'Check backend retries',
      ownerName: 'Maria',
      dueDateText: 'Thursday',
      priority: null,
      status: 'confirmed',
      missingInformation: [],
      evidenceQuote: 'Maria: I will investigate.',
      reviewStatus: 'active',
    },
    {
      id: 'action-2',
      summary: 'Needs owner action',
      description: 'Unassigned work',
      ownerName: null,
      dueDateText: null,
      priority: null,
      status: 'candidate',
      missingInformation: ['owner'],
      evidenceQuote: 'Someone should look into this.',
      reviewStatus: 'active',
    },
  ],
  decisions: [
    {
      id: 'decision-1',
      summary: 'Keep lastReadAt',
      description: 'Store it for one more release',
      context: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'Keep lastReadAt on the server.' },
      reviewStatus: 'active',
    },
  ],
  risks: [
    {
      id: 'risk-1',
      description: 'Duplicate notifications',
      impact: 'User confusion',
      mitigation: null,
      ownerName: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'Users report duplicates.' },
      reviewStatus: 'active',
    },
  ],
  openQuestions: [
    {
      id: 'question-1',
      question: 'How many users were affected?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: ['action-1'],
      evidence: { quote: 'How many users were affected?' },
      reviewStatus: 'active',
    },
  ],
});

const usage = {
  model: 'claude-haiku-5-5',
  inputTokens: 10,
  uncachedInputTokens: 10,
  outputTokens: 5,
  cacheCreationInputTokens: 0,
  cacheReadInputTokens: 0,
  totalInputTokens: 10,
  totalTokens: 15,
};

const cost = {
  amount: 0.001,
  currency: 'USD' as const,
  isEstimated: true,
  status: 'complete' as const,
};

describe('ReviewMeetingStep', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it(
    'edits all categories, rejects/restores, and copies selected actions',
    async () => {
      const user = userEvent.setup();
      let draft = buildDraft();
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', {
        ...navigator,
        clipboard: { writeText },
      });

      const onChange = vi.fn((next: MeetingAnalysisDraft) => {
        draft = next;
        rerender(
          <ReviewMeetingStep
            draft={draft}
            validation={{ isValid: true, errors: [], warnings: [] }}
            usage={usage}
            cost={cost}
            showFieldErrors={false}
            onChange={onChange}
          />,
        );
      });

      const { rerender } = renderWithProviders(
        <ReviewMeetingStep
          draft={draft}
          validation={{ isValid: true, errors: [], warnings: [] }}
          usage={usage}
          cost={cost}
          showFieldErrors={false}
          onChange={onChange}
        />,
      );

      expect(screen.getByText('Committed')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Thursday')).toBeInTheDocument();

      fireEvent.change(screen.getByDisplayValue('Investigate retries'), {
        target: { value: 'Investigate retries edited' },
      });
      fireEvent.change(screen.getByDisplayValue('Keep lastReadAt'), {
        target: { value: 'Keep lastReadAt edited' },
      });
      fireEvent.change(screen.getByDisplayValue('Duplicate notifications'), {
        target: { value: 'Duplicate notifications edited' },
      });
      fireEvent.change(
        screen.getByDisplayValue('How many users were affected?'),
        {
          target: { value: 'How many users were affected edited?' },
        },
      );
      expect(onChange).toHaveBeenCalled();

      await user.click(
        screen.getByRole('checkbox', {
          name: /select action investigate retries edited/i,
        }),
      );
      expect(
        screen.getByRole('button', { name: /copy selected action items/i }),
      ).toBeEnabled();

      await user.click(
        screen.getByRole('button', { name: /copy selected action items/i }),
      );
      await waitFor(() => {
        expect(writeText).toHaveBeenCalled();
      });
      expect(writeText.mock.calls[0]?.[0]).toContain(
        'Investigate retries edited',
      );
      expect(
        await screen.findByText(/Copied 1 action to clipboard/i),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: /reject action investigate retries edited/i,
        }),
      );
      await user.click(
        screen.getByRole('button', {
          name: /reject decision keep lastreadat edited/i,
        }),
      );
      await user.click(
        screen.getByRole('button', {
          name: /reject risk duplicate notifications edited/i,
        }),
      );
      await user.click(
        screen.getByRole('button', {
          name: /reject open question how many users were affected edited/i,
        }),
      );

      expect(screen.getByText(/Rejected items \(4\)/i)).toBeInTheDocument();

      await user.click(screen.getByText(/Rejected items \(4\)/i));
      await user.click(
        screen.getByRole('button', {
          name: /restore action investigate retries edited/i,
        }),
      );
      expect(
        screen.getByDisplayValue('Investigate retries edited'),
      ).not.toBeDisabled();
    },
    20_000,
  );
});
