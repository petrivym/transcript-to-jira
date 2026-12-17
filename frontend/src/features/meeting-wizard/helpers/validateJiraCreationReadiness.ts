import type {
  JiraIssueType,
  JiraProject,
} from '../../../shared/services';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
  EditableActionDraft,
} from '../types/meetingDraft';

/** Issue types a user may pick for an export. Any other returned type is shown disabled. */
export const SELECTABLE_ISSUE_TYPE_NAMES = ['Task', 'Bug', 'Story'] as const;

export type SelectableIssueTypeName =
  (typeof SELECTABLE_ISSUE_TYPE_NAMES)[number];

/** Canonical selectable name of a Jira issue type, or null when it is not selectable. */
export const getSelectableIssueTypeName = (
  issueType: JiraIssueType,
): SelectableIssueTypeName | null => {
  if (issueType.subtask) {
    return null;
  }
  const normalized = issueType.name.trim().toLowerCase();
  return (
    SELECTABLE_ISSUE_TYPE_NAMES.find(
      (name) => name.toLowerCase() === normalized,
    ) ?? null
  );
};

const findIssueTypeByName = (
  issueTypes: JiraIssueType[],
  name: SelectableIssueTypeName,
): JiraIssueType | null =>
  issueTypes.find((item) => getSelectableIssueTypeName(item) === name) ??
  null;

/** Returned issue types that can be selected (Task, Bug, Story), in API order. */
export const getAvailableExportIssueTypes = (
  issueTypes: JiraIssueType[],
): {
  defaultTaskIssueType: JiraIssueType | null;
  availableIssueTypes: JiraIssueType[];
} => {
  const availableIssueTypes = issueTypes.filter(
    (item) => getSelectableIssueTypeName(item) !== null,
  );

  return {
    defaultTaskIssueType: findIssueTypeByName(availableIssueTypes, 'Task'),
    availableIssueTypes,
  };
};

/**
 * User overrides of the Jira issue type, keyed by Action ID. Values are type
 * names (not Jira ids) so a selection stays valid when the Board or Project
 * changes; ids are resolved from the current project's metadata.
 */
export type IssueTypeSelectionByActionId = Record<
  string,
  SelectableIssueTypeName
>;

/** Selected type name for an action: user override, then AI suggestion, then Task. */
export const resolveActionIssueTypeName = (
  action: Pick<EditableActionDraft, 'id' | 'jiraIssueType'>,
  selections: IssueTypeSelectionByActionId,
): SelectableIssueTypeName =>
  selections[action.id] ?? (action.jiraIssueType === 'Bug' ? 'Bug' : 'Task');

/**
 * Resolve a type name to the Jira issue type id of the current project.
 * Returns null when the project does not offer it; never substitutes another type.
 */
export const resolveExportIssueTypeId = (
  issueTypeName: SelectableIssueTypeName,
  availableIssueTypes: JiraIssueType[],
): string | null =>
  findIssueTypeByName(availableIssueTypes, issueTypeName)?.id ?? null;

export interface JiraCreationValidationInput {
  isConnected: boolean;
  selectedBoardId?: string | null;
  destinationProject: JiraProject | null;
  projects: JiraProject[];
  projectsLoaded: boolean;
  issueTypes: JiraIssueType[];
  issueTypesLoaded: boolean;
  issueTypeByActionId: IssueTypeSelectionByActionId;
  draft: ActiveMeetingDraft;
  analysisValidation?: AnalysisValidation | null;
}

export interface JiraCreationValidationResult {
  errors: string[];
  errorCount: number;
  isReady: boolean;
}

export const validateJiraCreationReadiness = ({
  isConnected,
  selectedBoardId = null,
  destinationProject,
  projects,
  projectsLoaded,
  issueTypes,
  issueTypesLoaded,
  issueTypeByActionId,
  draft,
  analysisValidation = null,
}: JiraCreationValidationInput): JiraCreationValidationResult => {
  const errors: string[] = [];

  if (!isConnected) {
    errors.push('Jira connection is not active.');
  }

  if (!destinationProject) {
    errors.push(
      selectedBoardId
        ? 'Select a destination Jira project.'
        : 'Select a Jira board.',
    );
  } else if (
    projectsLoaded &&
    projects.length > 0 &&
    !projects.some((project) => project.key === destinationProject.key)
  ) {
    errors.push('Selected Jira project is not available for this board.');
  }

  const { availableIssueTypes } = getAvailableExportIssueTypes(issueTypes);

  const hasNoCreatableIssueTypes =
    Boolean(destinationProject) &&
    issueTypesLoaded &&
    availableIssueTypes.length === 0;

  if (hasNoCreatableIssueTypes) {
    errors.push(
      'No creatable Task, Bug or Story issue types are available for this Jira project.',
    );
  }

  const activeActions = draft.actions.filter(
    (action) => action.reviewStatus !== 'rejected',
  );

  activeActions.forEach((action, index) => {
    if (action.summary.trim().length === 0) {
      errors.push(`Task #${index + 1} is missing a summary.`);
    }

    if (hasNoCreatableIssueTypes) {
      return;
    }

    const selectedName = resolveActionIssueTypeName(
      action,
      issueTypeByActionId,
    );
    const selectedIssueTypeId = resolveExportIssueTypeId(
      selectedName,
      availableIssueTypes,
    );

    if (selectedIssueTypeId) {
      return;
    }

    // Every Action always has a selected type (user choice, else AI suggestion,
    // else Task). It can only be unresolvable here when the project's issue
    // types are not known yet, which the board/project errors already cover.
    if (issueTypesLoaded && destinationProject) {
      errors.push(
        `Task #${index + 1}: the "${selectedName}" issue type is not available in Jira project ${destinationProject.key}. Choose another type or another project.`,
      );
    }
  });

  if (analysisValidation?.errors?.length) {
    errors.push(...analysisValidation.errors);
  }

  return {
    errors,
    errorCount: errors.length,
    isReady: errors.length === 0,
  };
};
