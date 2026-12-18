import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createJiraIssues,
  fetchJiraAssignableUsers,
  fetchJiraBoardProjects,
  fetchJiraBoards,
  fetchJiraProjectIssueTypes,
  testJiraConnection,
  type JiraBoard,
  type JiraIssueType,
  type JiraProject,
} from '../../../../shared/services';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { buildJiraIssueDescription } from '../../helpers/buildJiraIssueDescription';
import type {
  ActiveMeetingDraft,
  EditableActionDraft,
} from '../../types/meetingDraft';
import { ExportResultsStep } from './ExportResultsStep';

vi.mock('../../../../shared/services', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../shared/services')>();
  return {
    ...actual,
    testJiraConnection: vi.fn(),
    fetchJiraBoards: vi.fn(),
    fetchJiraBoardProjects: vi.fn(),
    fetchJiraProjectIssueTypes: vi.fn(),
    fetchJiraAssignableUsers: vi.fn(),
    createJiraIssues: vi.fn(),
  };
});

const mockedTestJiraConnection = vi.mocked(testJiraConnection);
const mockedFetchJiraBoards = vi.mocked(fetchJiraBoards);
const mockedFetchJiraBoardProjects = vi.mocked(fetchJiraBoardProjects);
const mockedFetchJiraProjectIssueTypes = vi.mocked(fetchJiraProjectIssueTypes);
const mockedFetchJiraAssignableUsers = vi.mocked(fetchJiraAssignableUsers);
const mockedCreateJiraIssues = vi.mocked(createJiraIssues);

const TJT_PROJECT: JiraProject = {
  id: '10033',
  key: 'TJT',
  name: 'Transcript to Jira Test',
};

const SCRUM_PROJECT: JiraProject = {
  id: '10000',
  key: 'SCRUM',
  name: 'Voice2Task',
};

const BOARDS: JiraBoard[] = [
  { id: '12', name: 'TJT board', type: 'simple', project: TJT_PROJECT },
  { id: '20', name: 'Cross-team board', type: 'scrum', project: null },
];

const TJT_ISSUE_TYPES: JiraIssueType[] = [
  { id: '10043', name: 'Task', subtask: false },
  { id: '10042', name: 'Bug', subtask: false },
];

const SCRUM_ISSUE_TYPES: JiraIssueType[] = [
  { id: '10004', name: 'Story', subtask: false },
  { id: '10001', name: 'Epic', subtask: false },
];

const createAction = (
  id: string,
  overrides: Partial<EditableActionDraft> = {},
): EditableActionDraft => ({
  id,
  summary: `Action ${id}`,
  description: `Description for ${id}`,
  assignee: null,
  assigneeCandidates: [],
  ownerName: null,
  dueDateText: null,
  dueDate: null,
  priority: null,
  status: 'confirmed',
  jiraIssueType: 'Task',
  missingInformation: [],
  acceptanceCriteria: [],
  evidenceQuote: 'Quote',
  reviewStatus: 'active',
  ...overrides,
});

const createDraft = (actions: EditableActionDraft[]): ActiveMeetingDraft => ({
  actions,
  decisions: [],
  risks: [],
  openQuestions: [],
});

describe('ExportResultsStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedTestJiraConnection.mockResolvedValue({
      connected: true,
      user: { displayName: 'Yaroslav Petriv' },
    });
    mockedFetchJiraBoards.mockResolvedValue(BOARDS);
    mockedFetchJiraBoardProjects.mockImplementation(async (boardId) => {
      if (boardId === '12') return [TJT_PROJECT];
      if (boardId === '20') return [TJT_PROJECT, SCRUM_PROJECT];
      return [];
    });
    mockedFetchJiraAssignableUsers.mockResolvedValue([]);
    mockedFetchJiraProjectIssueTypes.mockImplementation(async (projectKey) => {
      if (projectKey === 'TJT') return TJT_ISSUE_TYPES;
      if (projectKey === 'SCRUM') return SCRUM_ISSUE_TYPES;
      return [];
    });
  });

  it('loads Jira boards, resolves single-project board automatically, defaults Actions to Task, and creates issues in that project', async () => {
    const user = userEvent.setup();
    mockedCreateJiraIssues.mockResolvedValue({
      summary: { total: 2, created: 2, failed: 0 },
      results: [
        {
          index: 0,
          clientId: 'a1',
          summary: '[AI-generated] Disable login submit button',
          status: 'created',
          id: '10100',
          key: 'TJT-10',
          url: 'https://example.atlassian.net/browse/TJT-10',
        },
        {
          index: 1,
          clientId: 'a2',
          summary: '[AI-generated] Fix refresh-token race condition',
          status: 'created',
          id: '10101',
          key: 'TJT-11',
          url: 'https://example.atlassian.net/browse/TJT-11',
        },
      ],
    });

    const action1 = createAction('a1', {
      summary: 'Disable login submit button',
    });
    const action2 = createAction('a2', {
      summary: 'Fix refresh-token race condition',
    });
    const draft = createDraft([action1, action2]);

    renderWithProviders(<ExportResultsStep draft={draft} />);

    const boardSelect = await screen.findByRole('combobox', {
      name: /jira board/i,
    });
    expect(screen.getByText('Select a Jira board.')).toBeInTheDocument();

    await user.click(boardSelect);
    await user.click(await screen.findByRole('option', { name: 'TJT board' }));

    expect(mockedFetchJiraBoardProjects).toHaveBeenCalledWith(
      '12',
      expect.any(AbortSignal),
    );
    expect(
      await screen.findByText('TJT — Transcript to Jira Test'),
    ).toBeInTheDocument();

    const firstSelect = screen.getByRole('combobox', {
      name: /issue type for disable login submit button/i,
    });
    const secondSelect = screen.getByRole('combobox', {
      name: /issue type for fix refresh-token race condition/i,
    });

    await waitFor(() => {
      expect(firstSelect).toHaveTextContent('Task');
      expect(secondSelect).toHaveTextContent('Task');
    });

    // Change Action 2 to Bug independently
    await user.click(secondSelect);
    await user.click(await screen.findByRole('option', { name: 'Bug' }));
    expect(secondSelect).toHaveTextContent('Bug');
    expect(firstSelect).toHaveTextContent('Task');

    const createButton = screen.getByRole('button', {
      name: 'Create Jira Issues',
    });
    await waitFor(() => {
      expect(createButton).toBeEnabled();
    });

    await user.click(createButton);

    expect(mockedCreateJiraIssues).toHaveBeenCalledWith({
      projectKey: 'TJT',
      issues: [
        {
          clientId: 'a1',
          issueTypeId: '10043',
          summary: '[AI-generated] Disable login submit button',
          description: buildJiraIssueDescription(action1, draft),
        },
        {
          clientId: 'a2',
          issueTypeId: '10042',
          summary: '[AI-generated] Fix refresh-token race condition',
          description: buildJiraIssueDescription(action2, draft),
        },
      ],
    });
  });

  it('exports each accepted Follow-up as one unassigned Task with its evidence and never creates it twice', async () => {
    const user = userEvent.setup();
    mockedCreateJiraIssues.mockResolvedValue({
      summary: { total: 1, created: 1, failed: 0 },
      results: [
        {
          index: 0,
          clientId: 'followup-1',
          summary: '[AI-generated] Update the API documentation',
          status: 'created',
          id: '10200',
          key: 'TJT-20',
          url: 'https://example.atlassian.net/browse/TJT-20',
        },
      ],
    });

    const followUp = createAction('followup-1', {
      summary: 'Update the API documentation',
      description: 'Update the API documentation before the release.',
      status: 'candidate',
      ownerName: null,
      dueDateText: 'before the release',
      missingInformation: ['Responsible person'],
      evidenceQuote:
        'Sarah: We need to update the API documentation before the release.',
    });
    const draft = createDraft([followUp]);

    renderWithProviders(<ExportResultsStep draft={draft} />);

    await user.click(
      await screen.findByRole('combobox', { name: /jira board/i }),
    );
    await user.click(await screen.findByRole('option', { name: 'TJT board' }));
    await screen.findByText('TJT — Transcript to Jira Test');

    // The Follow-up defaults to a Task, Unassigned, with no picked due date.
    await waitFor(() => {
      expect(
        screen.getByRole('combobox', {
          name: /issue type for update the api documentation/i,
        }),
      ).toHaveTextContent('Task');
    });

    const createButton = screen.getByRole('button', {
      name: 'Create Jira Issues',
    });
    await waitFor(() => expect(createButton).toBeEnabled());
    await user.click(createButton);

    expect(mockedCreateJiraIssues).toHaveBeenCalledTimes(1);
    const payload = mockedCreateJiraIssues.mock.calls[0]![0];
    expect(payload.issues).toHaveLength(1);
    expect(payload.issues[0]).toEqual({
      clientId: 'followup-1',
      issueTypeId: '10043',
      summary: '[AI-generated] Update the API documentation',
      description: buildJiraIssueDescription(followUp, draft),
    });
    expect(payload.issues[0]).not.toHaveProperty('assigneeAccountId');
    expect(payload.issues[0]).not.toHaveProperty('dueDate');
    const descriptionText = JSON.stringify(payload.issues[0]!.description);
    expect(descriptionText).toContain('Evidence');
    expect(descriptionText).toContain(
      'Sarah: We need to update the API documentation before the release.',
    );
    // An unassigned ticket says nothing about a missing owner.
    expect(descriptionText).not.toContain('Responsible person');

    // Once created, clicking again must not create a duplicate ticket.
    await screen.findByText('TJT-20');
    await waitFor(() => expect(createButton).toBeDisabled());
    fireEvent.click(createButton);
    expect(mockedCreateJiraIssues).toHaveBeenCalledTimes(1);
  });

  it('lets the user pick a destination project for a multi-project board and refreshes Issue Types when project changes', async () => {
    const user = userEvent.setup();
    const action = createAction('a1', {
      summary: 'Prepare monitoring dashboard',
    });
    const draft = createDraft([action]);

    renderWithProviders(<ExportResultsStep draft={draft} />);

    const boardSelect = await screen.findByRole('combobox', {
      name: /jira board/i,
    });
    await user.click(boardSelect);
    await user.click(
      await screen.findByRole('option', { name: 'Cross-team board' }),
    );

    const projectSelect = await screen.findByRole('combobox', {
      name: /destination project/i,
    });
    expect(
      screen.getByText('Select a destination Jira project.'),
    ).toBeInTheDocument();

    // Pick TJT first -> loads TJT issue types (Task default)
    await user.click(projectSelect);
    await user.click(
      await screen.findByRole('option', {
        name: 'TJT — Transcript to Jira Test',
      }),
    );

    const issueTypeSelect = screen.getByRole('combobox', {
      name: /issue type for prepare monitoring dashboard/i,
    });
    await waitFor(() => {
      expect(issueTypeSelect).toHaveTextContent('Task');
    });

    // Switch project to SCRUM -> refreshes issue types to Story/Epic (no Task default, dropdown stays enabled)
    await user.click(projectSelect);
    await user.click(
      await screen.findByRole('option', { name: 'SCRUM — Voice2Task' }),
    );

    expect(mockedFetchJiraProjectIssueTypes).toHaveBeenCalledWith(
      'SCRUM',
      expect.any(AbortSignal),
    );
    await waitFor(() => {
      expect(issueTypeSelect).not.toHaveAttribute('aria-disabled', 'true');
      expect(
        screen.getByText(
          '"Task" is not available in this project. Select an available issue type.',
        ),
      ).toBeInTheDocument();
    });

    await user.click(issueTypeSelect);
    await user.click(await screen.findByRole('option', { name: 'Story' }));
    expect(issueTypeSelect).toHaveTextContent('Story');
  });

  it('handles boards fetch error with retry and empty issue types with clear error', async () => {
    const user = userEvent.setup();
    mockedFetchJiraBoards
      .mockRejectedValueOnce(new Error('Boards unavailable'))
      .mockResolvedValueOnce(BOARDS);
    mockedFetchJiraProjectIssueTypes.mockResolvedValue([]);

    renderWithProviders(
      <ExportResultsStep
        draft={createDraft([
          createAction('a1', { summary: 'Prepare monitoring dashboard' }),
        ])}
      />,
    );

    expect(await screen.findByText('Boards unavailable')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry/i }));

    const boardSelect = await screen.findByRole('combobox', {
      name: /jira board/i,
    });
    await user.click(boardSelect);
    await user.click(await screen.findByRole('option', { name: 'TJT board' }));

    expect(
      (
        await screen.findAllByText(
          'No creatable issue types are available for this Jira project.',
        )
      ).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('combobox', {
        name: /issue type for prepare monitoring dashboard/i,
      }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('renders structured ADF preview and updates immediately when outcomes are edited, rejected, or restored', async () => {
    const action = createAction('a1', {
      summary: 'Roll out caching',
      description: 'Add Redis layer.',
      ownerName: 'Dana',
      missingInformation: ['Confirm TTL'],
      acceptanceCriteria: [],
      evidenceQuote: 'Dana will add Redis caching.',
    });
    const decision = {
      id: 'd1',
      summary: 'Use Redis cluster',
      description: 'Shared cache across pods.',
      context: null,
      relatedActionIds: ['a1'],
      evidence: { quote: '' },
      reviewStatus: 'active' as const,
    };
    const initialDraft: ActiveMeetingDraft = {
      actions: [action],
      decisions: [decision],
      risks: [],
      openQuestions: [],
    };

    const { rerender } = renderWithProviders(
      <ExportResultsStep
        draft={initialDraft}
        jiraConfig={{ board: BOARDS[0], project: TJT_PROJECT, issueType: null }}
      />,
    );

    expect(
      await screen.findByText('[AI-generated] Roll out caching'),
    ).toBeInTheDocument();
    expect(screen.getByText('Related Decisions')).toBeInTheDocument();
    expect(screen.getByText(/Use Redis cluster/)).toBeInTheDocument();

    rerender(
      <ExportResultsStep
        draft={{
          ...initialDraft,
          decisions: [{ ...decision, reviewStatus: 'rejected' }],
        }}
        jiraConfig={{ board: BOARDS[0], project: TJT_PROJECT, issueType: null }}
      />,
    );
    expect(screen.queryByText('Related Decisions')).not.toBeInTheDocument();

    rerender(
      <ExportResultsStep
        draft={{
          ...initialDraft,
          decisions: [
            {
              ...decision,
              summary: 'Use managed Redis',
              reviewStatus: 'active',
            },
          ],
        }}
        jiraConfig={{ board: BOARDS[0], project: TJT_PROJECT, issueType: null }}
      />,
    );
    expect(screen.getByText('Related Decisions')).toBeInTheDocument();
    expect(screen.getByText(/Use managed Redis/)).toBeInTheDocument();
  });
});
