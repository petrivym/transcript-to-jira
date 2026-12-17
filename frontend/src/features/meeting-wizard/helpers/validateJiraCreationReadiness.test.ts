import { describe, expect, it } from 'vitest';
import type {
  ActiveMeetingDraft,
  EditableActionDraft,
} from '../types/meetingDraft';
import {
  getAvailableExportIssueTypes,
  validateJiraCreationReadiness,
} from './validateJiraCreationReadiness';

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

const PROJECT = { id: '10001', key: 'PROJ', name: 'Internal Platform' };
const TASK_TYPE = { id: '10043', name: 'Task', subtask: false };
const BUG_TYPE = { id: '10042', name: 'Bug', subtask: false };
const STORY_TYPE = { id: '10041', name: 'Story', subtask: false };

describe('getAvailableExportIssueTypes', () => {
  it('returns all non-subtask creatable issue types with Task first when present', () => {
    const result = getAvailableExportIssueTypes([
      STORY_TYPE,
      BUG_TYPE,
      TASK_TYPE,
      { id: '10039', name: 'Subtask', subtask: true },
    ]);

    expect(result.defaultTaskIssueType).toEqual(TASK_TYPE);
    expect(result.availableIssueTypes).toEqual([
      TASK_TYPE,
      STORY_TYPE,
      BUG_TYPE,
    ]);
  });

  it('returns all non-subtask types and null default when Task is unavailable', () => {
    const result = getAvailableExportIssueTypes([STORY_TYPE, BUG_TYPE]);

    expect(result.defaultTaskIssueType).toBeNull();
    expect(result.availableIssueTypes).toEqual([STORY_TYPE, BUG_TYPE]);
  });
});

describe('validateJiraCreationReadiness', () => {
  it('returns ready when connected, project exists, and active actions have valid issue types', () => {
    const result = validateJiraCreationReadiness({
      isConnected: true,
      destinationProject: PROJECT,
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [TASK_TYPE, BUG_TYPE, STORY_TYPE],
      issueTypesLoaded: true,
      issueTypeByActionId: { '2': STORY_TYPE.id },
      draft: createDraft([
        createAction('1'),
        createAction('2'),
        createAction('3', { summary: '', reviewStatus: 'rejected' }),
      ]),
    });

    expect(result.isReady).toBe(true);
    expect(result.errorCount).toBe(0);
    expect(result.errors).toEqual([]);
  });

  it('requires explicit selection when Task is unavailable and becomes ready once an available type is selected', () => {
    const beforeSelect = validateJiraCreationReadiness({
      isConnected: true,
      destinationProject: PROJECT,
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [STORY_TYPE, BUG_TYPE],
      issueTypesLoaded: true,
      issueTypeByActionId: {},
      draft: createDraft([createAction('1')]),
    });

    expect(beforeSelect.isReady).toBe(false);
    expect(beforeSelect.errors).toContain('Select an issue type for Task #1.');

    const afterSelect = validateJiraCreationReadiness({
      isConnected: true,
      destinationProject: PROJECT,
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [STORY_TYPE, BUG_TYPE],
      issueTypesLoaded: true,
      issueTypeByActionId: { '1': STORY_TYPE.id },
      draft: createDraft([createAction('1')]),
    });

    expect(afterSelect.isReady).toBe(true);
    expect(afterSelect.errorCount).toBe(0);
  });

  it('reports a clear error when Jira returns no creatable issue types', () => {
    const result = validateJiraCreationReadiness({
      isConnected: true,
      destinationProject: PROJECT,
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [],
      issueTypesLoaded: true,
      issueTypeByActionId: {},
      draft: createDraft([createAction('1')]),
    });

    expect(result.isReady).toBe(false);
    expect(result.errors).toContain(
      'No creatable issue types are available for this Jira project.',
    );
  });

  it('flags unavailable per-action issue types and empty summaries', () => {
    const result = validateJiraCreationReadiness({
      isConnected: true,
      destinationProject: PROJECT,
      projects: [PROJECT],
      projectsLoaded: true,
      issueTypes: [TASK_TYPE],
      issueTypesLoaded: true,
      issueTypeByActionId: { '1': BUG_TYPE.id },
      draft: createDraft([
        createAction('1', { summary: '   ' }),
        createAction('2', { summary: 'Valid task' }),
      ]),
    });

    expect(result.isReady).toBe(false);
    expect(result.errors).toContain('Task #1 is missing a summary.');
    expect(result.errors).toContain('Task #1 has an unavailable issue type.');
  });
});
