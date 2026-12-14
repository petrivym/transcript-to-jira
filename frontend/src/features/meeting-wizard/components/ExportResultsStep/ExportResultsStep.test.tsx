import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createJiraIssues,
  fetchJiraProjectIssueTypes,
  fetchJiraProjects,
  testJiraConnection,
  type JiraIssueType,
  type JiraProject,
} from '../../../../shared/services';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import {
  buildJiraIssueDescription,
} from '../../helpers/buildJiraIssueDescription';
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
    fetchJiraProjects: vi.fn(),
    fetchJiraProjectIssueTypes: vi.fn(),
    createJiraIssues: vi.fn(),
  };
});

const mockedTestJiraConnection = vi.mocked(testJiraConnection);
const mockedFetchJiraProjects = vi.mocked(fetchJiraProjects);
const mockedFetchJiraProjectIssueTypes = vi.mocked(fetchJiraProjectIssueTypes);
const mockedCreateJiraIssues = vi.mocked(createJiraIssues);

const PROJECTS: JiraProject[] = [
  { id: '10001', key: 'PROJ', name: 'Internal Platform' },
];

const ISSUE_TYPES_WITH_TASK_AND_BUG: JiraIssueType[] = [
  { id: '10041', name: 'Story', description: 'A story', subtask: false },
  { id: '10043', name: 'Task', description: 'A task', subtask: false },
  { id: '10042', name: 'Bug', description: 'A bug', subtask: false },
];

const createAction = (
  id: string,
  overrides: Partial<EditableActionDraft> = {},
): EditableActionDraft => ({
  id,
  summary: `Action ${id}`,
  description: `Description for ${id}`,
  ownerName: null,
  dueDateText: null,
  priority: null,
  status: 'confirmed',
  missingInformation: [],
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
    mockedFetchJiraProjects.mockResolvedValue(PROJECTS);
    mockedFetchJiraProjectIssueTypes.mockResolvedValue(
      ISSUE_TYPES_WITH_TASK_AND_BUG,
    );
  });

  it('does not render Destination project UI and defaults every active Action to Task', async () => {
    renderWithProviders(
      <ExportResultsStep
        draft={createDraft([
          createAction('a1', { summary: 'Disable login submit button' }),
          createAction('a2', { summary: 'Fix refresh-token race condition' }),
        ])}
      />,
    );

    expect(
      screen.queryByText(/destination project/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/project key/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/project name/i)).not.toBeInTheDocument();

    const firstSelect = await screen.findByRole('combobox', {
      name: /issue type for disable login submit button/i,
    });
    const secondSelect = screen.getByRole('combobox', {
      name: /issue type for fix refresh-token race condition/i,
    });

    await waitFor(() => {
      expect(firstSelect).toHaveTextContent('Task');
      expect(secondSelect).toHaveTextContent('Task');
    });
  });

  it('allows changing one Action to Bug without affecting others, changing back to Task, and sends individual issueTypeIds in payload', async () => {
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
          key: 'PROJ-10',
          url: 'https://example.atlassian.net/browse/PROJ-10',
        },
        {
          index: 1,
          clientId: 'a2',
          summary: '[AI-generated] Fix refresh-token race condition',
          status: 'created',
          id: '10101',
          key: 'PROJ-11',
          url: 'https://example.atlassian.net/browse/PROJ-11',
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

    const firstSelect = await screen.findByRole('combobox', {
      name: /issue type for disable login submit button/i,
    });
    const secondSelect = screen.getByRole('combobox', {
      name: /issue type for fix refresh-token race condition/i,
    });

    await waitFor(() => {
      expect(firstSelect).toHaveTextContent('Task');
      expect(secondSelect).toHaveTextContent('Task');
    });

    // Change Action 2 to Bug -> Action 1 stays Task
    await user.click(secondSelect);
    await user.click(await screen.findByRole('option', { name: 'Bug' }));
    expect(secondSelect).toHaveTextContent('Bug');
    expect(firstSelect).toHaveTextContent('Task');

    // Change Action 2 back to Task, then back to Bug to verify round-trip
    await user.click(secondSelect);
    await user.click(await screen.findByRole('option', { name: 'Task' }));
    expect(secondSelect).toHaveTextContent('Task');

    await user.click(secondSelect);
    await user.click(await screen.findByRole('option', { name: 'Bug' }));
    expect(secondSelect).toHaveTextContent('Bug');

    const createButton = screen.getByRole('button', {
      name: 'Create Jira Issues',
    });
    await waitFor(() => {
      expect(createButton).toBeEnabled();
    });

    await user.click(createButton);

    expect(mockedCreateJiraIssues).toHaveBeenCalledWith({
      projectKey: 'PROJ',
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

    expect(
      await screen.findByText('All 2 Jira issues were created successfully.'),
    ).toBeInTheDocument();
  });

  it('disables the Issue Type dropdown while loading and enables it with actual Jira issue types once loaded', async () => {
    let resolveIssueTypes!: (items: JiraIssueType[]) => void;
    mockedFetchJiraProjectIssueTypes.mockReturnValue(
      new Promise<JiraIssueType[]>((resolve) => {
        resolveIssueTypes = resolve;
      }),
    );

    renderWithProviders(
      <ExportResultsStep
        draft={createDraft([
          createAction('a1', { summary: 'Prepare monitoring dashboard' }),
        ])}
      />,
    );

    const select = await screen.findByRole('combobox', {
      name: /issue type for prepare monitoring dashboard/i,
    });
    expect(select).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText(/loading issue types/i)).toBeInTheDocument();

    resolveIssueTypes([
      { id: '10041', name: 'Story', subtask: false },
      { id: '10043', name: 'Task', subtask: false },
    ]);

    await waitFor(() => {
      expect(select).not.toHaveAttribute('aria-disabled', 'true');
      expect(select).toHaveTextContent('Task');
    });

    const user = userEvent.setup();
    await user.click(select);
    expect(
      await screen.findByRole('option', { name: 'Task' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Story' })).toBeInTheDocument();
  });

  it('keeps dropdown enabled when Task is unavailable, allows selecting an available type, and sends its ID in payload', async () => {
    const user = userEvent.setup();
    mockedFetchJiraProjectIssueTypes.mockResolvedValue([
      { id: '10004', name: 'Story', subtask: false },
      { id: '10001', name: 'Epic', subtask: false },
    ]);
    mockedCreateJiraIssues.mockResolvedValue({
      summary: { total: 1, created: 1, failed: 0 },
      results: [
        {
          index: 0,
          clientId: 'a1',
          summary: '[AI-generated] Prepare monitoring dashboard',
          status: 'created',
          id: '10200',
          key: 'PROJ-20',
          url: 'https://example.atlassian.net/browse/PROJ-20',
        },
      ],
    });

    const action = createAction('a1', {
      summary: 'Prepare monitoring dashboard',
    });
    const draft = createDraft([action]);

    renderWithProviders(<ExportResultsStep draft={draft} />);

    const select = await screen.findByRole('combobox', {
      name: /issue type for prepare monitoring dashboard/i,
    });
    await waitFor(() => {
      expect(select).not.toHaveAttribute('aria-disabled', 'true');
    });

    // Does not silently assign Story; prompts user to select an issue type
    expect(
      screen.getByText('Select an issue type for Task #1.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Create Jira Issues' }),
    ).toBeDisabled();

    await user.click(select);
    await user.click(await screen.findByRole('option', { name: 'Story' }));
    expect(select).toHaveTextContent('Story');

    const createButton = screen.getByRole('button', {
      name: 'Create Jira Issues',
    });
    await waitFor(() => {
      expect(createButton).toBeEnabled();
    });

    await user.click(createButton);
    expect(mockedCreateJiraIssues).toHaveBeenCalledWith({
      projectKey: 'PROJ',
      issues: [
        {
          clientId: 'a1',
          issueTypeId: '10004',
          summary: '[AI-generated] Prepare monitoring dashboard',
          description: buildJiraIssueDescription(action, draft),
        },
      ],
    });
  });

  it('disables dropdown and shows a clear error when Jira returns no creatable issue types', async () => {
    mockedFetchJiraProjectIssueTypes.mockResolvedValue([]);

    renderWithProviders(
      <ExportResultsStep
        draft={createDraft([
          createAction('a1', { summary: 'Prepare monitoring dashboard' }),
        ])}
      />,
    );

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
    expect(
      screen.getByRole('button', { name: 'Create Jira Issues' }),
    ).toBeDisabled();
  });

  it('excludes rejected Actions from preview, counts, and creation payload', async () => {
    const user = userEvent.setup();
    mockedCreateJiraIssues.mockResolvedValue({
      summary: { total: 1, created: 1, failed: 0 },
      results: [
        {
          index: 0,
          clientId: 'a1',
          summary: '[AI-generated] Active task',
          status: 'created',
          id: '10105',
          key: 'PROJ-15',
          url: 'https://example.atlassian.net/browse/PROJ-15',
        },
      ],
    });

    const activeAction = createAction('a1', {
      summary: 'Active task',
      reviewStatus: 'active',
    });
    const rejectedAction = createAction('a2', {
      summary: 'Rejected task',
      reviewStatus: 'rejected',
    });
    const draft = createDraft([activeAction, rejectedAction]);

    renderWithProviders(<ExportResultsStep draft={draft} />);

    expect(
      await screen.findByText('[AI-generated] Active task'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Rejected task/)).not.toBeInTheDocument();

    const createButton = screen.getByRole('button', {
      name: 'Create Jira Issues',
    });
    await waitFor(() => {
      expect(createButton).toBeEnabled();
    });

    await user.click(createButton);

    expect(mockedCreateJiraIssues).toHaveBeenCalledWith({
      projectKey: 'PROJ',
      issues: [
        {
          clientId: 'a1',
          issueTypeId: '10043',
          summary: '[AI-generated] Active task',
          description: buildJiraIssueDescription(activeAction, draft),
        },
      ],
    });
  });

  it('handles partial failures and retries only failed issues with their individual issueTypeId', async () => {
    const user = userEvent.setup();
    mockedCreateJiraIssues
      .mockResolvedValueOnce({
        summary: { total: 2, created: 1, failed: 1 },
        results: [
          {
            index: 0,
            clientId: 'a1',
            summary: '[AI-generated] First task',
            status: 'created',
            id: '10101',
            key: 'PROJ-11',
            url: 'https://example.atlassian.net/browse/PROJ-11',
          },
          {
            index: 1,
            clientId: 'a2',
            summary: '[AI-generated] Second bug',
            status: 'failed',
            error: 'Temporary Jira error',
          },
        ],
      })
      .mockResolvedValueOnce({
        summary: { total: 1, created: 1, failed: 0 },
        results: [
          {
            index: 0,
            clientId: 'a2',
            summary: '[AI-generated] Second bug',
            status: 'created',
            id: '10102',
            key: 'PROJ-12',
            url: 'https://example.atlassian.net/browse/PROJ-12',
          },
        ],
      });

    const firstAction = createAction('a1', { summary: 'First task' });
    const secondAction = createAction('a2', { summary: 'Second bug' });
    const draft = createDraft([firstAction, secondAction]);

    renderWithProviders(
      <ExportResultsStep draft={draft} issueTypeByActionId={{ a2: '10042' }} />,
    );

    const createButton = await screen.findByRole('button', {
      name: 'Create Jira Issues',
    });
    await waitFor(() => {
      expect(createButton).toBeEnabled();
    });

    await user.click(createButton);

    expect(
      await screen.findByText('Created 1 of 2 issues. 1 failed.'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /retry failed issues \(1\)/i }),
    );

    expect(mockedCreateJiraIssues).toHaveBeenLastCalledWith({
      projectKey: 'PROJ',
      issues: [
        {
          clientId: 'a2',
          issueTypeId: '10042',
          summary: '[AI-generated] Second bug',
          description: buildJiraIssueDescription(secondAction, draft),
        },
      ],
    });
    expect(
      await screen.findByText('All 2 Jira issues were created successfully.'),
    ).toBeInTheDocument();
  });

  it('renders structured ADF preview matching the submitted payload and updates immediately when outcomes are edited, rejected, or restored', async () => {
    const action = createAction('a1', {
      summary: 'Roll out caching',
      description: 'Add Redis layer.',
      ownerName: 'Dana',
      missingInformation: ['Confirm TTL'],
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
      <ExportResultsStep draft={initialDraft} />,
    );

    expect(
      await screen.findByText('[AI-generated] Roll out caching'),
    ).toBeInTheDocument();
    expect(screen.getByText('Add Redis layer.')).toBeInTheDocument();
    expect(screen.getByText('Related Decisions')).toBeInTheDocument();
    expect(screen.getByText(/Use Redis cluster/)).toBeInTheDocument();
    expect(screen.getByText('Confirm TTL')).toBeInTheDocument();
    expect(
      screen.getByText('Dana will add Redis caching.'),
    ).toBeInTheDocument();

    // Reject decision -> immediately disappears from preview
    rerender(
      <ExportResultsStep
        draft={{
          ...initialDraft,
          decisions: [{ ...decision, reviewStatus: 'rejected' }],
        }}
      />,
    );
    expect(screen.queryByText('Related Decisions')).not.toBeInTheDocument();

    // Restore and edit decision -> immediately reappears with updated text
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
      />,
    );
    expect(screen.getByText('Related Decisions')).toBeInTheDocument();
    expect(screen.getByText(/Use managed Redis/)).toBeInTheDocument();
  });
});
