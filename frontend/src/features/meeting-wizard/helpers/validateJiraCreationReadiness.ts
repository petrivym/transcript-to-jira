import type {
  JiraConfiguration,
  JiraIssueType,
  JiraProject,
} from '../../../shared/services';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
} from '../types/meetingDraft';

export interface JiraCreationValidationInput {
  isConnected: boolean;
  configuration: JiraConfiguration;
  projects: JiraProject[];
  projectsLoaded: boolean;
  issueTypes: JiraIssueType[];
  issueTypesLoaded: boolean;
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
  configuration,
  projects,
  projectsLoaded,
  issueTypes,
  issueTypesLoaded,
  draft,
  analysisValidation = null,
}: JiraCreationValidationInput): JiraCreationValidationResult => {
  const errors: string[] = [];

  if (!isConnected) {
    errors.push('Jira connection is not active.');
  }

  const selectedProject = configuration.project;
  const selectedIssueType = configuration.issueType;

  if (!selectedProject) {
    errors.push('Select a destination Jira project.');
  } else if (
    projectsLoaded &&
    !projects.some((project) => project.key === selectedProject.key)
  ) {
    errors.push('Selected Jira project is not available.');
  }

  if (!selectedIssueType) {
    errors.push('Select a Jira issue type.');
  } else if (
    selectedProject &&
    issueTypesLoaded &&
    !issueTypes.some((issueType) => issueType.id === selectedIssueType.id)
  ) {
    errors.push('Selected issue type is not available for this project.');
  }

  draft.actions.forEach((action, index) => {
    if (action.summary.trim().length === 0) {
      errors.push(`Task #${index + 1} is missing a summary.`);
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
