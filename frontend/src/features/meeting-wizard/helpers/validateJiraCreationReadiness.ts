import type {
  JiraIssueType,
  JiraProject,
} from '../../../shared/services';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
  EditableActionDraft,
  JiraIssueTypeName,
} from '../types/meetingDraft';

const EXPORT_ISSUE_TYPE_NAMES = new Set(['task', 'bug']);

const findIssueTypeByName = (
  issueTypes: JiraIssueType[],
  name: JiraIssueTypeName,
): JiraIssueType | null =>
  issueTypes.find(
    (item) => item.name.trim().toLowerCase() === name.toLowerCase(),
  ) ?? null;

export const getAvailableExportIssueTypes = (
  issueTypes: JiraIssueType[],
): {
  defaultTaskIssueType: JiraIssueType | null;
  availableIssueTypes: JiraIssueType[];
} => {
  const nonSubtasks = issueTypes.filter((item) => !item.subtask);
  const taskAndBug = nonSubtasks.filter((item) =>
    EXPORT_ISSUE_TYPE_NAMES.has(item.name.trim().toLowerCase()),
  );

  const defaultTaskIssueType = findIssueTypeByName(taskAndBug, 'Task');
  const bugIssueType = findIssueTypeByName(taskAndBug, 'Bug');

  const availableIssueTypes = [
    ...(defaultTaskIssueType ? [defaultTaskIssueType] : []),
    ...(bugIssueType ? [bugIssueType] : []),
  ];

  return {
    defaultTaskIssueType,
    availableIssueTypes,
  };
};

/** Resolve the Jira issue type id for an action from AI suggestion, then Task default. */
export const resolveExportIssueTypeId = (
  action: Pick<EditableActionDraft, 'jiraIssueType'>,
  availableIssueTypes: JiraIssueType[],
  defaultTaskIssueType: JiraIssueType | null,
): string | null => {
  const preferredName: JiraIssueTypeName =
    action.jiraIssueType === 'Bug' ? 'Bug' : 'Task';
  const preferred = findIssueTypeByName(availableIssueTypes, preferredName);
  if (preferred) {
    return preferred.id;
  }
  return defaultTaskIssueType?.id ?? availableIssueTypes[0]?.id ?? null;
};

export interface JiraCreationValidationInput {
  isConnected: boolean;
  selectedBoardId?: string | null;
  destinationProject: JiraProject | null;
  projects: JiraProject[];
  projectsLoaded: boolean;
  issueTypes: JiraIssueType[];
  issueTypesLoaded: boolean;
  issueTypeByActionId: Record<string, string | null>;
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

  const { defaultTaskIssueType, availableIssueTypes } =
    getAvailableExportIssueTypes(issueTypes);

  const hasNoCreatableIssueTypes =
    Boolean(destinationProject) &&
    issueTypesLoaded &&
    availableIssueTypes.length === 0;

  if (hasNoCreatableIssueTypes) {
    errors.push(
      'No creatable Task or Bug issue types are available for this Jira project.',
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

    const selectedIssueTypeId =
      action.id in issueTypeByActionId
        ? issueTypeByActionId[action.id]
        : resolveExportIssueTypeId(
            action,
            availableIssueTypes,
            defaultTaskIssueType,
          );

    if (!selectedIssueTypeId) {
      errors.push(`Select an issue type for Task #${index + 1}.`);
      return;
    }

    if (!availableIssueTypes.some((item) => item.id === selectedIssueTypeId)) {
      errors.push(`Task #${index + 1} has an unavailable issue type.`);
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
