import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchJiraProjectIssueTypes,
  fetchJiraProjects,
  testJiraConnection,
  type JiraIssueType,
  type JiraProject,
} from '../../../../shared/services';
import { renderWithProviders } from '../../../../test/renderWithProviders';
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
  };
});

const mockedTestJiraConnection = vi.mocked(testJiraConnection);
const mockedFetchJiraProjects = vi.mocked(fetchJiraProjects);
const mockedFetchJiraProjectIssueTypes = vi.mocked(fetchJiraProjectIssueTypes);

const PROJECTS: JiraProject[] = [
  { id: '10001', key: 'PROJ', name: 'Internal Platform' },
  { id: '10002', key: 'DEV', name: 'Development' },
];

const PROJ_ISSUE_TYPES: JiraIssueType[] = [
  { id: '10043', name: 'Task', description: 'A task', subtask: false },
  { id: '10042', name: 'Bug', description: 'A bug', subtask: false },
];

const DEV_ISSUE_TYPES: JiraIssueType[] = [
  { id: '20001', name: 'Story', description: 'A story', subtask: false },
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
    mockedFetchJiraProjectIssueTypes.mockImplementation(async (projectKey) => {
      if (projectKey === 'PROJ') return PROJ_ISSUE_TYPES;
      if (projectKey === 'DEV') return DEV_ISSUE_TYPES;
      return [];
    });
  });

  it('shows projects loading state, then loads projects and keeps issue type disabled until a project is selected', async () => {
    let resolveProjects!: (projects: JiraProject[]) => void;
    mockedFetchJiraProjects.mockReturnValue(
      new Promise<JiraProject[]>((resolve) => {
        resolveProjects = resolve;
      }),
    );

    renderWithProviders(
      <ExportResultsStep draft={createDraft([createAction('1')])} />,
    );

    expect(
      screen.getByRole('heading', { name: 'Create Jira Issues' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/loading jira projects/i)).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: /issue type/i }),
    ).toHaveAttribute('aria-disabled', 'true');

    resolveProjects(PROJECTS);

    expect(
      await screen.findByRole('combobox', { name: /destination project/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Connected')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /create.*jira issues/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/this action will create issues in jira\./i),
    ).not.toBeInTheDocument();
  });

  it('selects project, loads issue types, selects issue type, updates preview and validation to 0 errors, and clears issue type when project changes', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <ExportResultsStep
        draft={createDraft([
          createAction('1', { summary: 'Update export endpoint' }),
        ])}
      />,
    );

    const projectSelect = await screen.findByRole('combobox', {
      name: /destination project/i,
    });

    // Initially missing project and issue type -> 2 validation errors
    expect(
      screen.getByText('Select a destination Jira project.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Select a Jira issue type.')).toBeInTheDocument();

    await user.click(projectSelect);
    await user.click(
      await screen.findByRole('option', { name: 'PROJ — Internal Platform' }),
    );

    expect(mockedFetchJiraProjectIssueTypes).toHaveBeenCalledWith(
      'PROJ',
      expect.any(AbortSignal),
    );
    expect(screen.getByText('Internal Platform')).toBeInTheDocument();

    const issueTypeSelect = await screen.findByRole('combobox', {
      name: /issue type/i,
    });
    await waitFor(() => {
      expect(issueTypeSelect).not.toHaveAttribute('aria-disabled', 'true');
    });

    await user.click(issueTypeSelect);
    await user.click(await screen.findByRole('option', { name: 'Task' }));

    // Preview shows actual issue type and project key, and validation errors drop to 0
    expect(screen.getByText('Update export endpoint')).toBeInTheDocument();
    expect(
      screen.queryByText('Select a destination Jira project.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Select a Jira issue type.'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();

    // Switching project clears previously selected issue type and fetches new issue types
    await user.click(projectSelect);
    await user.click(
      await screen.findByRole('option', { name: 'DEV — Development' }),
    );

    expect(mockedFetchJiraProjectIssueTypes).toHaveBeenCalledWith(
      'DEV',
      expect.any(AbortSignal),
    );
    expect(
      await screen.findByText('Select a Jira issue type.'),
    ).toBeInTheDocument();
  });

  it('handles project and issue type fetch errors with retry', async () => {
    const user = userEvent.setup();
    mockedFetchJiraProjects
      .mockRejectedValueOnce(new Error('Projects unavailable'))
      .mockResolvedValueOnce(PROJECTS);
    mockedFetchJiraProjectIssueTypes
      .mockRejectedValueOnce(new Error('Issue types unavailable'))
      .mockResolvedValueOnce(PROJ_ISSUE_TYPES);

    renderWithProviders(
      <ExportResultsStep draft={createDraft([createAction('1')])} />,
    );

    expect(
      await screen.findByText('Projects unavailable'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));

    const projectSelect = await screen.findByRole('combobox', {
      name: /destination project/i,
    });
    await user.click(projectSelect);
    await user.click(
      await screen.findByRole('option', { name: 'PROJ — Internal Platform' }),
    );

    expect(
      await screen.findByText('Issue types unavailable'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));

    const issueTypeSelect = await screen.findByRole('combobox', {
      name: /issue type/i,
    });
    await waitFor(() => {
      expect(issueTypeSelect).not.toHaveAttribute('aria-disabled', 'true');
    });
  });

  it('limits preview to 3 issues, shows Showing 3 of N tasks, and reports empty task summary validation error', async () => {
    renderWithProviders(
      <ExportResultsStep
        draft={createDraft([
          createAction('1', { summary: 'First task' }),
          createAction('2', { summary: 'Second task' }),
          createAction('3', { summary: 'Third task' }),
          createAction('4', { summary: '   ' }),
          createAction('5', { summary: 'Fifth task' }),
        ])}
        jiraConfig={{
          project: PROJECTS[0],
          issueType: PROJ_ISSUE_TYPES[0],
        }}
      />,
    );

    expect(await screen.findByText('Connected')).toBeInTheDocument();
    expect(screen.getByText('First task')).toBeInTheDocument();
    expect(screen.getByText('Second task')).toBeInTheDocument();
    expect(screen.getByText('Third task')).toBeInTheDocument();
    expect(screen.queryByText('Fifth task')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 3 of 5 tasks')).toBeInTheDocument();
    expect(screen.getByText('Task #4 is missing a summary.')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('renders empty states when no projects or no issues exist and disconnected state on connection failure', async () => {
    mockedTestJiraConnection.mockRejectedValue(new Error('Not configured'));
    mockedFetchJiraProjects.mockResolvedValue([]);

    renderWithProviders(<ExportResultsStep draft={createDraft([])} />);

    expect(await screen.findByText('Disconnected')).toBeInTheDocument();
    expect(
      screen.getByText('No Jira projects available for this account.'),
    ).toBeInTheDocument();
    expect(screen.getByText('No issues to create.')).toBeInTheDocument();
  });
});
