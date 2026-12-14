import type {
  JiraIssueType,
  JiraProject,
} from '../../../shared/services';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
} from '../types/meetingDraft';

export const getAvailableExportIssueTypes = (
  issueTypes: JiraIssueType[],
): {
  defaultTaskIssueType: JiraIssueType | null;
  availableIssueTypes: JiraIssueType[];
} => {
  const nonSubtasks = issueTypes.filter((item) => !item.subtask);

  const defaultTaskIssueType =
    nonSubtasks.find((item) => item.name.trim().toLowerCase() === 'task') ??
    null;

  // Preserve all actual creatable non-subtask Jira issue types, placing Task first when present
  const availableIssueTypes = defaultTaskIssueType
    ? [
        defaultTaskIssueType,
        ...nonSubtasks.filter((item) => item.id !== defaultTaskIssueType.id),
      ]
    : nonSubtasks;

  return {
    defaultTaskIssueType,
    availableIssueTypes,
  };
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
      'No creatable issue types are available for this Jira project.',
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
        : (defaultTaskIssueType?.id ?? null);

    if (!selectedIssueTypeId) {
      errors.push(`Select an issue type for Task #${index + 1}.`);
    } else if (
      issueTypesLoaded &&
      !availableIssueTypes.some((item) => item.id === selectedIssueTypeId)
    ) {
      errors.push(`Task #${index + 1} has an unavailable issue type.`);
    }
  });

  if (analysisValidation?.errors.length) {
    errors.push(...analysisValidation.errors);
  }

  return {
    errors,
    errorCount: errors.length,
    isReady: errors.length === 0,
  };
};
