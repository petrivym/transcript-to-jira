import { fireEvent, screen, within } from '@testing-library/react';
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
      assignee: null,
      assigneeCandidates: [],
      ownerName: 'Maria',
      dueDateText: 'Thursday',
      dueDate: null,
      priority: null,
      status: 'confirmed',
      jiraIssueType: 'Task',
      missingInformation: [],
      acceptanceCriteria: [
        {
          id: 'criterion-1',
          description: 'Retries stop after three attempts',
          evidence: { quote: 'Retries stop after three attempts.' },
          reviewStatus: 'active',
        },
      ],
      evidenceQuote: 'Maria: I will investigate.',
      reviewStatus: 'active',
    },
    {
      id: 'action-2',
      summary: 'Needs owner action',
      description: 'Unassigned work',
      assignee: null,
      assigneeCandidates: [],
      ownerName: null,
      dueDateText: null,
      dueDate: null,
      priority: null,
      status: 'candidate',
      jiraIssueType: 'Task',
      missingInformation: ['owner'],
      acceptanceCriteria: [],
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
    {
      id: 'decision-shared',
      summary: 'Share daily status',
      description: 'Until retries are fixed',
      context: null,
      relatedActionIds: ['action-1', 'action-2'],
      evidence: { quote: 'Share daily status.' },
      reviewStatus: 'active',
    },
    {
      id: 'decision-meeting',
      summary: 'Keep Friday standup',
      description: 'General cadence decision',
      context: null,
      relatedActionIds: [],
      evidence: { quote: 'Keep Friday standup.' },
      reviewStatus: 'active',
    },
    {
      id: 'decision-invalid',
      summary: 'Orphan decision',
      description: 'Linked to a missing action',
      context: null,
      relatedActionIds: ['missing-action'],
      evidence: { quote: 'Orphan decision quote.' },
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
    {
      id: 'question-meeting',
      question: 'Should we notify customers?',
      context: null,
      relatedActionSummary: null,
      ownerName: null,
      relatedActionIds: [],
      evidence: { quote: 'Should we notify customers?' },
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

const renderReview = (
  draft: MeetingAnalysisDraft,
  onChange: (next: MeetingAnalysisDraft) => void,
) =>
  renderWithProviders(
    <ReviewMeetingStep
      draft={draft}
      validation={{ isValid: true, errors: [], warnings: [] }}
      usage={usage}
      cost={cost}
      onChange={onChange}
    />,
  );

describe('ReviewMeetingStep', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('groups related outcomes under actions and keeps meeting-level outcomes separate', () => {
    renderReview(buildDraft(), vi.fn());

    expect(
      screen.getByRole('navigation', { name: /review sections/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Actions \(2\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Meeting-level \(3\)/i).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText(/Related Context \(4 of 4 added\)/i)).toBeInTheDocument();

    const actionsSection = document.getElementById('review-section-actions');
    expect(actionsSection).not.toBeNull();
    expect(
      within(actionsSection as HTMLElement).getByDisplayValue(
        'Keep lastReadAt',
      ),
    ).toBeInTheDocument();
    expect(
      within(actionsSection as HTMLElement).getAllByDisplayValue(
        'Share daily status',
      ),
    ).toHaveLength(2);

    const meetingSection = document.getElementById(
      'review-section-meeting-level',
    );
    expect(meetingSection).not.toBeNull();
    expect(
      within(meetingSection as HTMLElement).getByDisplayValue(
        'Keep Friday standup',
      ),
    ).toBeInTheDocument();
    expect(
      within(meetingSection as HTMLElement).getByDisplayValue(
        'Orphan decision',
      ),
    ).toBeInTheDocument();
    expect(
      within(meetingSection as HTMLElement).getByDisplayValue(
        'Should we notify customers?',
      ),
    ).toBeInTheDocument();
    expect(
      within(meetingSection as HTMLElement).queryByDisplayValue(
        'Keep lastReadAt',
      ),
    ).not.toBeInTheDocument();
  }, 20_000);

  it('highlights required action fields when they are empty', () => {
    const draft = buildDraft();
    draft.actions[0] = {
      ...draft.actions[0]!,
      summary: '',
      description: '',
    };

    renderReview(draft, vi.fn());

    expect(screen.getByText(/summary is required/i)).toBeInTheDocument();
    expect(screen.getByText(/description is required/i)).toBeInTheDocument();
  });

  it('resolves candidate action warnings and clears missing information', async () => {
    const user = userEvent.setup();
    let draft = buildDraft();
    const onChange = vi.fn((next: MeetingAnalysisDraft) => {
      draft = next;
      rerender(
        <ReviewMeetingStep
          draft={draft}
          validation={{ isValid: true, errors: [], warnings: [] }}
          usage={usage}
          cost={cost}
          onChange={onChange}
        />,
      );
    });

    const { rerender } = renderReview(draft, onChange);

    expect(screen.getByText(/Needs owner/i)).toBeInTheDocument();
    expect(screen.getByText(/Missing: owner/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: /resolve warnings for action needs owner action/i,
      }),
    );

    expect(draft.actions.find((item) => item.id === 'action-2')).toMatchObject({
      status: 'confirmed',
      missingInformation: [],
    });
    expect(screen.queryByText(/Missing: owner/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /resolve warnings for action needs owner action/i,
      }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText(/Committed/i).length).toBeGreaterThan(0);
  }, 20_000);

  it('links meeting-level decisions and open questions into an action Related Context', async () => {
    const user = userEvent.setup();
    let draft = buildDraft();
    const onChange = vi.fn((next: MeetingAnalysisDraft) => {
      draft = next;
      rerender(
        <ReviewMeetingStep
          draft={draft}
          validation={{ isValid: true, errors: [], warnings: [] }}
          usage={usage}
          cost={cost}
          onChange={onChange}
        />,
      );
    });

    const { rerender } = renderReview(draft, onChange);

    const meetingSection = document.getElementById(
      'review-section-meeting-level',
    ) as HTMLElement;

    await user.click(
      within(meetingSection).getByLabelText(
        /link decision keep friday standup to action/i,
      ),
    );
    await user.click(
      await screen.findByRole('option', { name: /investigate retries/i }),
    );

    expect(
      draft.decisions.find((item) => item.id === 'decision-meeting')
        ?.relatedActionIds,
    ).toEqual(['action-1']);
    expect(
      within(meetingSection).queryByDisplayValue('Keep Friday standup'),
    ).not.toBeInTheDocument();

    const actionsSection = document.getElementById(
      'review-section-actions',
    ) as HTMLElement;
    expect(
      within(actionsSection).getByDisplayValue('Keep Friday standup'),
    ).toBeInTheDocument();

    await user.click(
      within(meetingSection).getByLabelText(
        /link open question should we notify customers\? to action/i,
      ),
    );
    await user.click(
      await screen.findByRole('option', { name: /needs owner action/i }),
    );

    expect(
      draft.openQuestions.find((item) => item.id === 'question-meeting'),
    ).toMatchObject({
      relatedActionIds: ['action-2'],
      relatedActionSummary: 'Needs owner action',
    });
    expect(
      within(meetingSection).queryByDisplayValue('Should we notify customers?'),
    ).not.toBeInTheDocument();
    expect(
      within(actionsSection).getByDisplayValue('Should we notify customers?'),
    ).toBeInTheDocument();
  }, 20_000);

  it('edits a shared outcome once and removes it from one action only', async () => {
    const user = userEvent.setup();
    let draft = buildDraft();
    const onChange = vi.fn((next: MeetingAnalysisDraft) => {
      draft = next;
      rerender(
        <ReviewMeetingStep
          draft={draft}
          validation={{ isValid: true, errors: [], warnings: [] }}
          usage={usage}
          cost={cost}
          onChange={onChange}
        />,
      );
    });

    const { rerender } = renderReview(draft, onChange);

    expect(screen.getAllByDisplayValue('Share daily status')).toHaveLength(2);

    fireEvent.change(screen.getAllByDisplayValue('Share daily status')[0]!, {
      target: { value: 'Share daily status edited' },
    });

    expect(
      draft.decisions.filter((item) => item.id === 'decision-shared'),
    ).toHaveLength(1);
    expect(
      draft.decisions.find((item) => item.id === 'decision-shared')?.summary,
    ).toBe('Share daily status edited');
    expect(
      screen.getAllByDisplayValue('Share daily status edited'),
    ).toHaveLength(2);

    // Remove detaches it from the first action only; the second keeps it.
    await user.click(
      screen.getAllByRole('button', {
        name: /remove decision share daily status edited from this action/i,
      })[0]!,
    );

    expect(
      draft.decisions.find((item) => item.id === 'decision-shared')
        ?.relatedActionIds,
    ).toEqual(['action-2']);
    expect(
      screen.getAllByDisplayValue('Share daily status edited'),
    ).toHaveLength(1);
  }, 20_000);

  it('keeps related outcomes after rejecting an action and restores grouping on restore', async () => {
    const user = userEvent.setup();
    let draft = buildDraft();
    const onChange = vi.fn((next: MeetingAnalysisDraft) => {
      draft = next;
      rerender(
        <ReviewMeetingStep
          draft={draft}
          validation={{ isValid: true, errors: [], warnings: [] }}
          usage={usage}
          cost={cost}
          onChange={onChange}
        />,
      );
    });

    const { rerender } = renderReview(draft, onChange);

    await user.click(
      screen.getByRole('button', {
        name: /reject action investigate retries/i,
      }),
    );

    expect(
      draft.actions.find((item) => item.id === 'action-1')?.reviewStatus,
    ).toBe('rejected');
    expect(
      draft.decisions.find((item) => item.id === 'decision-1')?.reviewStatus,
    ).toBe('active');
    expect(
      draft.decisions.find((item) => item.id === 'decision-1')
        ?.relatedActionIds,
    ).toEqual(['action-1']);

    const actionsSection = document.getElementById(
      'review-section-actions',
    ) as HTMLElement;
    expect(
      within(actionsSection).getByDisplayValue('Investigate retries'),
    ).toBeDisabled();
    expect(
      within(actionsSection).getByDisplayValue('Keep lastReadAt'),
    ).toBeInTheDocument();
    expect(
      within(actionsSection).getByDisplayValue('Duplicate notifications'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Rejected items/i)).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: /restore action investigate retries/i,
      }),
    );

    expect(
      draft.actions.find((item) => item.id === 'action-1')?.reviewStatus,
    ).toBe('active');
    expect(screen.getByText(/Related Context \(4 of 4 added\)/i)).toBeInTheDocument();
    expect(
      within(actionsSection).getByDisplayValue('Investigate retries'),
    ).not.toBeDisabled();
    expect(
      within(actionsSection).getByDisplayValue('Keep lastReadAt'),
    ).toBeInTheDocument();
  }, 20_000);

  it('edits and rejects/restores the Action acceptance criteria card', async () => {
    const user = userEvent.setup();
    let draft = buildDraft();
    const onChange = vi.fn((next: MeetingAnalysisDraft) => {
      draft = next;
      rerender(
        <ReviewMeetingStep
          draft={draft}
          validation={{ isValid: true, errors: [], warnings: [] }}
          usage={usage}
          cost={cost}
          onChange={onChange}
        />,
      );
    });

    const { rerender } = renderReview(draft, onChange);

    const actionsSection = document.getElementById(
      'review-section-actions',
    ) as HTMLElement;
    // One card per Action: bulleted Description and Evidence lists.
    expect(
      within(actionsSection).getByDisplayValue(
        '• Retries stop after three attempts',
      ),
    ).toBeInTheDocument();
    expect(
      within(actionsSection).getByDisplayValue(
        '• Retries stop after three attempts.',
      ),
    ).toBeInTheDocument();
    expect(
      within(actionsSection).getByText('Acceptance Criteria'),
    ).toBeInTheDocument();

    fireEvent.change(
      within(actionsSection).getByDisplayValue(
        '• Retries stop after three attempts',
      ),
      {
        target: { value: '• Retries stop after five attempts' },
      },
    );

    expect(
      draft.actions
        .find((item) => item.id === 'action-1')
        ?.acceptanceCriteria.find((item) => item.id === 'criterion-1')
        ?.description,
    ).toBe('Retries stop after five attempts');

    await user.click(
      screen.getByRole('button', {
        name: /reject acceptance criteria for investigate retries/i,
      }),
    );

    expect(
      draft.actions
        .find((item) => item.id === 'action-1')
        ?.acceptanceCriteria.find((item) => item.id === 'criterion-1')
        ?.reviewStatus,
    ).toBe('rejected');
    expect(
      screen.getByDisplayValue('• Retries stop after five attempts'),
    ).toBeDisabled();

    await user.click(
      screen.getByRole('button', {
        name: /restore acceptance criteria for investigate retries/i,
      }),
    );

    expect(
      draft.actions
        .find((item) => item.id === 'action-1')
        ?.acceptanceCriteria.find((item) => item.id === 'criterion-1')
        ?.reviewStatus,
    ).toBe('active');
    expect(
      screen.getByDisplayValue('• Retries stop after five attempts'),
    ).not.toBeDisabled();
  }, 20_000);

  it('edits categories and rejects/restores items', async () => {
    const user = userEvent.setup();
    let draft = buildDraft();

    const onChange = vi.fn((next: MeetingAnalysisDraft) => {
      draft = next;
      rerender(
        <ReviewMeetingStep
          draft={draft}
          validation={{ isValid: true, errors: [], warnings: [] }}
          usage={usage}
          cost={cost}
          onChange={onChange}
        />,
      );
    });

    const { rerender } = renderReview(draft, onChange);

    expect(screen.getByText('Committed')).toBeInTheDocument();
    // Relative wording cannot become a date, so the picker shows it as a hint.
    expect(screen.getByText(/Transcript said "Thursday"/i)).toBeInTheDocument();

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
    fireEvent.change(
      screen.getByDisplayValue('• Retries stop after three attempts'),
      {
        target: { value: '• Retries stop after three attempts edited' },
      },
    );
    expect(onChange).toHaveBeenCalled();

    // Related context is detached with Remove (Reject only exists on Actions).
    await user.click(
      screen.getByRole('button', {
        name: /remove decision keep lastreadat edited from this action/i,
      }),
    );
    await user.click(
      screen.getByRole('button', {
        name: /remove risk duplicate notifications edited from this action/i,
      }),
    );
    await user.click(
      screen.getByRole('button', {
        name: /remove open question how many users were affected edited\? from this action/i,
      }),
    );
    await user.click(
      screen.getByRole('button', {
        name: /reject acceptance criteria for investigate retries edited/i,
      }),
    );
    await user.click(
      screen.getByRole('button', {
        name: /reject action investigate retries edited/i,
      }),
    );

    expect(screen.queryByText(/Rejected items/i)).not.toBeInTheDocument();
    expect(
      screen.getByDisplayValue('Investigate retries edited'),
    ).toBeDisabled();
    // Detached from its only action, the decision becomes meeting-level.
    expect(
      within(
        document.getElementById('review-section-meeting-level') as HTMLElement,
      ).getByDisplayValue('Keep lastReadAt edited'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: /restore action investigate retries edited/i,
      }),
    );
    expect(
      screen.getByDisplayValue('Investigate retries edited'),
    ).not.toBeDisabled();
  }, 20_000);
});
