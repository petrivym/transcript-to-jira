import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Heading,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@eleks-ui/components';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import type {
  JiraConfiguration,
  JiraConnectionStatus,
} from '../../../../shared/services';
import { validateJiraCreationReadiness } from '../../helpers/validateJiraCreationReadiness';
import { useJiraConfigurationData } from '../../hooks/useJiraConfigurationData';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
} from '../../types/meetingDraft';

const MAX_PREVIEW_ISSUES = 3;

const EMPTY_JIRA_CONFIGURATION: JiraConfiguration = {
  project: null,
  issueType: null,
};

interface ExportResultsStepProps {
  draft: ActiveMeetingDraft;
  validation?: AnalysisValidation | null;
  jiraConfig?: JiraConfiguration;
  onJiraConfigChange?: (nextConfig: JiraConfiguration) => void;
  initialConnection?: JiraConnectionStatus;
}

export const ExportResultsStep = ({
  draft,
  validation = null,
  jiraConfig,
  onJiraConfigChange,
  initialConnection,
}: ExportResultsStepProps) => {
  const [internalConfig, setInternalConfig] = useState<JiraConfiguration>(
    EMPTY_JIRA_CONFIGURATION,
  );

  const activeConfig = jiraConfig ?? internalConfig;
  const updateConfig = (next: JiraConfiguration) => {
    if (onJiraConfigChange) {
      onJiraConfigChange(next);
    } else {
      setInternalConfig(next);
    }
  };

  const selectedProject = activeConfig.project;
  const selectedIssueType = activeConfig.issueType;

  const {
    connection,
    isCheckingConnection,
    projects,
    isLoadingProjects,
    projectsLoaded,
    projectsError,
    retryProjects,
    issueTypes,
    isLoadingIssueTypes,
    issueTypesLoaded,
    issueTypesError,
    retryIssueTypes,
  } = useJiraConfigurationData({
    selectedProjectKey: selectedProject?.key ?? null,
    initialConnection,
  });

  // Ensure selected issue type still belongs to the loaded issue types for the current project
  useEffect(() => {
    if (
      selectedIssueType &&
      issueTypesLoaded &&
      !issueTypes.some((item) => item.id === selectedIssueType.id)
    ) {
      updateConfig({
        project: selectedProject,
        issueType: null,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueTypesLoaded, issueTypes, selectedIssueType?.id]);

  const isConnected = Boolean(connection?.connected);
  const workspaceName = isConnected
    ? connection?.instanceName || connection?.user?.displayName || 'Jira Cloud'
    : 'Not connected';

  const handleProjectChange = (projectKey: string) => {
    const matchedProject =
      projects.find((project) => project.key === projectKey) ?? null;

    updateConfig({
      project: matchedProject,
      issueType: null,
    });
  };

  const handleIssueTypeChange = (issueTypeId: string) => {
    const matchedIssueType =
      issueTypes.find((item) => item.id === issueTypeId) ?? null;

    updateConfig({
      project: selectedProject,
      issueType: matchedIssueType,
    });
  };

  const readiness = validateJiraCreationReadiness({
    isConnected,
    configuration: activeConfig,
    projects,
    projectsLoaded,
    issueTypes,
    issueTypesLoaded,
    draft,
    analysisValidation: validation,
  });

  const totalIssues = draft.actions.length;
  const previewIssues = draft.actions.slice(0, MAX_PREVIEW_ISSUES);

  const selectedProjectValue =
    selectedProject && projects.some((p) => p.key === selectedProject.key)
      ? selectedProject.key
      : '';

  const selectedIssueTypeValue =
    selectedIssueType && issueTypes.some((t) => t.id === selectedIssueType.id)
      ? selectedIssueType.id
      : '';

  const hasCompleteDestination = Boolean(selectedProject && selectedIssueType);

  return (
    <Stack spacing={3}>
      <Heading
        variant="section"
        title="Create Jira Issues"
        subtitle="Review the destination and verify the issues generated from your transcript."
      />

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
          gap: 2,
        }}
      >
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle2" color="text.secondary">
                Jira connection
              </Typography>
              <Box>
                {isCheckingConnection ? (
                  <Chip size="small" label="Checking…" variant="outlined" />
                ) : isConnected ? (
                  <Chip
                    size="small"
                    color="success"
                    icon={<CheckCircleOutlineIcon />}
                    label="Connected"
                  />
                ) : (
                  <Chip
                    size="small"
                    color="default"
                    variant="outlined"
                    icon={<HighlightOffIcon />}
                    label="Disconnected"
                  />
                )}
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Workspace
                </Typography>
                <Typography variant="body2" fontWeight={500}>
                  {workspaceName}
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle2" color="text.secondary">
                Destination project
              </Typography>

              {isLoadingProjects ? (
                <Stack direction="row" spacing={1} alignItems="center">
                  <CircularProgress size={16} aria-label="Loading projects" />
                  <Typography variant="body2" color="text.secondary">
                    Loading Jira projects…
                  </Typography>
                </Stack>
              ) : projectsError ? (
                <Alert
                  severity="error"
                  action={
                    <Button
                      size="small"
                      color="inherit"
                      onClick={retryProjects}
                    >
                      Retry
                    </Button>
                  }
                >
                  {projectsError}
                </Alert>
              ) : projects.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No Jira projects available for this account.
                </Typography>
              ) : (
                <TextField
                  select
                  size="small"
                  fullWidth
                  label="Destination project"
                  value={selectedProjectValue}
                  onChange={(event) => handleProjectChange(event.target.value)}
                  inputProps={{ 'aria-label': 'Destination project' }}
                >
                  <MenuItem value="">
                    <em>Select a project…</em>
                  </MenuItem>
                  {projects.map((project) => (
                    <MenuItem key={project.id} value={project.key}>
                      {project.key} — {project.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}

              {selectedProject && (
                <Stack spacing={1}>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Project key
                    </Typography>
                    <Typography variant="body2" fontWeight={500}>
                      {selectedProject.key}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Project name
                    </Typography>
                    <Typography variant="body2" fontWeight={500}>
                      {selectedProject.name}
                    </Typography>
                  </Box>
                </Stack>
              )}

              <Divider flexItem />

              <Typography variant="subtitle2" color="text.secondary">
                Issue type
              </Typography>

              {isLoadingIssueTypes ? (
                <Stack direction="row" spacing={1} alignItems="center">
                  <CircularProgress
                    size={16}
                    aria-label="Loading issue types"
                  />
                  <Typography variant="body2" color="text.secondary">
                    Loading issue types…
                  </Typography>
                </Stack>
              ) : issueTypesError ? (
                <Alert
                  severity="error"
                  action={
                    <Button
                      size="small"
                      color="inherit"
                      onClick={retryIssueTypes}
                    >
                      Retry
                    </Button>
                  }
                >
                  {issueTypesError}
                </Alert>
              ) : selectedProject &&
                issueTypesLoaded &&
                issueTypes.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No creatable issue types found for {selectedProject.key}.
                </Typography>
              ) : (
                <TextField
                  select
                  size="small"
                  fullWidth
                  label="Issue type"
                  disabled={!selectedProject || issueTypes.length === 0}
                  value={selectedIssueTypeValue}
                  onChange={(event) =>
                    handleIssueTypeChange(event.target.value)
                  }
                  inputProps={{ 'aria-label': 'Issue type' }}
                >
                  <MenuItem value="">
                    <em>
                      {selectedProject
                        ? 'Select an issue type…'
                        : 'Select a project first'}
                    </em>
                  </MenuItem>
                  {issueTypes.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Stack>
          </CardContent>
        </Card>

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle2" color="text.secondary">
                Creation summary
              </Typography>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Issues to be created
                </Typography>
                <Typography variant="h5" component="p">
                  {totalIssues}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Validation errors
                </Typography>
                <Typography
                  variant="h5"
                  component="p"
                  color={
                    readiness.errorCount > 0 ? 'error.main' : 'success.main'
                  }
                >
                  {readiness.errorCount}
                </Typography>
              </Box>
              {readiness.errors.length > 0 && (
                <Alert severity="warning">
                  <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2 }}>
                    {readiness.errors.map((message) => (
                      <Typography key={message} component="li" variant="body2">
                        {message}
                      </Typography>
                    ))}
                  </Stack>
                </Alert>
              )}
            </Stack>
          </CardContent>
        </Card>
      </Box>

      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              gap={1}
            >
              <Typography variant="subtitle1" fontWeight={600}>
                Issues preview
              </Typography>
              {totalIssues > MAX_PREVIEW_ISSUES && (
                <Typography variant="body2" color="text.secondary">
                  Showing {MAX_PREVIEW_ISSUES} of {totalIssues} tasks
                </Typography>
              )}
            </Stack>

            {previewIssues.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No issues to create.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {!hasCompleteDestination && (
                  <Typography variant="body2" color="text.secondary">
                    Select a destination project and issue type to apply Jira
                    target details to these tasks.
                  </Typography>
                )}
                <Stack divider={<Divider flexItem />} spacing={1.5}>
                  {previewIssues.map((issue) => (
                    <Stack
                      key={issue.id}
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      spacing={1}
                    >
                      <Typography variant="body1" fontWeight={500}>
                        {issue.summary.trim() || 'Untitled issue'}
                      </Typography>
                      {(selectedIssueType || selectedProject) && (
                        <Stack direction="row" spacing={1} flexWrap="wrap">
                          {selectedIssueType && (
                            <Chip
                              size="small"
                              variant="outlined"
                              label={selectedIssueType.name}
                            />
                          )}
                          {selectedProject && (
                            <Chip
                              size="small"
                              variant="outlined"
                              label={selectedProject.key}
                            />
                          )}
                        </Stack>
                      )}
                    </Stack>
                  ))}
                </Stack>
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
};
