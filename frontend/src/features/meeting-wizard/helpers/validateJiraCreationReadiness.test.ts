import { describe, expect, it } from 'vitest';
import type {
  ActiveMeetingDraft,
  EditableActionDraft,
} from '../types/meetingDraft';
import { validateJiraCreationReadiness } from './validateJiraCreationReadiness';

const createAction = (
  id: string,
  overrides: Partial<EditableActionDraft> = {},
): EditableActionDraft => ({
  id,
  summary: `Action ${id}`,
  description: '',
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

const PROJECT = { id: '10001', key: 'PROJ', name: 'Internal Platform' };
const ISSUE_TYPE = { id: '10043', name: 'Task', subtask: false };

describe('validateJiraCreationReadiness', () => {
  it('returns ready with zero errors when connection, project, issue type, and task summaries are valid (even without descriptions)', () => {
    const result = validateJiraCreationReadiness({
      isConnected: true,
      configuration: { project: PROJECT, issueType: ISSUE_TYPE },
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [ISSUE_TYPE],
      issueTypesLoaded: true,
      draft: createDraft([createAction('1'), createAction('2')]),
    });

    expect(result.isReady).toBe(true);
    expect(result.errorCount).toBe(0);
    expect(result.errors).toEqual([]);
  });

  it('counts configuration errors once rather than multiplying per task', () => {
    const result = validateJiraCreationReadiness({
      isConnected: false,
      configuration: { project: null, issueType: null },
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [],
      issueTypesLoaded: false,
      draft: createDraft([
        createAction('1'),
        createAction('2'),
        createAction('3'),
      ]),
    });

    expect(result.isReady).toBe(false);
    expect(result.errorCount).toBe(3);
    expect(result.errors).toEqual([
      'Jira connection is not active.',
      'Select a destination Jira project.',
      'Select a Jira issue type.',
    ]);
  });

  it('flags empty task summaries and unavailable project or issue type', () => {
    const result = validateJiraCreationReadiness({
      isConnected: true,
      configuration: {
        project: { id: '999', key: 'OLD', name: 'Old Project' },
        issueType: { id: '888', name: 'Removed Type' },
      },
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [ISSUE_TYPE],
      issueTypesLoaded: true,
      draft: createDraft([
        createAction('1', { summary: '   ' }),
        createAction('2', { summary: 'Valid task' }),
      ]),
    });

    expect(result.isReady).toBe(false);
    expect(result.errorCount).toBe(3);
    expect(result.errors).toContain('Selected Jira project is not available.');
    expect(result.errors).toContain(
      'Selected issue type is not available for this project.',
    );
    expect(result.errors).toContain('Task #1 is missing a summary.');
  });
});
