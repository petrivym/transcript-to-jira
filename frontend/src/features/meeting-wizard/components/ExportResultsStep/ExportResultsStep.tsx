import { useEffect, useRef, useState } from 'react';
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
  LinearProgress,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@eleks-ui/components';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { ApiError, type AssigneeCandidate } from '../../../../shared/api';
import {
  createJiraIssues,
  type JiraConfiguration,
  type JiraConnectionStatus,
  type JiraIssueCreationItemResult,
} from '../../../../shared/services';
import {
  buildJiraIssueDescription,
  buildJiraIssuePayload,
} from '../../helpers/buildJiraIssueDescription';
import { formatAiGeneratedJiraSummary } from '../../helpers/formatAiGeneratedJiraSummary';
import {
  getAvailableExportIssueTypes,
  getSelectableIssueTypeName,
  resolveActionIssueTypeName,
  resolveExportIssueTypeId,
  validateJiraCreationReadiness,
  type IssueTypeSelectionByActionId,
  type SelectableIssueTypeName,
} from '../../helpers/validateJiraCreationReadiness';
import { useJiraConfigurationData } from '../../hooks/useJiraConfigurationData';
import { useJiraAssignableUsers } from '../../hooks/useJiraUsers';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
  EditableActionDraft,
} from '../../types/meetingDraft';
import { AssigneeSelect } from '../AssigneeSelect/AssigneeSelect';
import { DueDatePicker } from '../DueDatePicker/DueDatePicker';
import {
  IssueTypeBadge,
  IssueTypeIcon,
} from '../IssueTypeBadge/IssueTypeBadge';
import { WizardActionBar } from '../WizardActionBar/WizardActionBar';
import { AdfDescriptionPreview } from './AdfDescriptionPreview';

const EMPTY_JIRA_CONFIGURATION: JiraConfiguration = {
  board: null,
  project: null,
  issueType: null,
};

interface ExportResultsStepProps {
  draft: ActiveMeetingDraft;
  validation?: AnalysisValidation | null;
  jiraConfig?: JiraConfiguration;
  onJiraConfigChange?: (nextConfig: JiraConfiguration) => void;
  issueTypeByActionId?: IssueTypeSelectionByActionId;
  onIssueTypeByActionIdChange?: (next: IssueTypeSelectionByActionId) => void;
  /** Updates the Owner (Jira assignee) of Actions in the shared draft; null = Unassigned. */
  onActionAssigneesChange?: (
    updates: Record<string, AssigneeCandidate | null>,
  ) => void;
  /** Updates an Action's Due Date (`YYYY-MM-DD`, null = none) in the shared draft. */
  onActionDueDateChange?: (actionId: string, dueDate: string | null) => void;
  initialConnection?: JiraConnectionStatus;
  /** When set, a Back button is rendered in the same row as Create Jira Issues. */
  onBack?: () => void;
}

const getRequestErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Failed to create Jira issues. Please try again.';
};

export const ExportResultsStep = ({
  draft,
  validation = null,
  jiraConfig,
  onJiraConfigChange,
  issueTypeByActionId,
  onIssueTypeByActionIdChange,
  onActionAssigneesChange,
  onActionDueDateChange,
  initialConnection,
  onBack,
}: ExportResultsStepProps) => {
  /** Actions whose assignee was reset because the user is not in the project. */
  const [unavailableAssigneeByActionId, setUnavailableAssigneeByActionId] =
    useState<Record<string, string>>({});
  const [internalConfig, setInternalConfig] = useState<JiraConfiguration>(
    EMPTY_JIRA_CONFIGURATION,
  );
  const [internalIssueTypeByActionId, setInternalIssueTypeByActionId] =
    useState<IssueTypeSelectionByActionId>({});
  const [isCreating, setIsCreating] = useState(false);
  const [submittingCount, setSubmittingCount] = useState(0);
  const [resultsByActionId, setResultsByActionId] = useState<
    Record<string, JiraIssueCreationItemResult>
  >({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const submittingRef = useRef(false);

  const activeConfig = jiraConfig ?? internalConfig;
  const updateConfig = (next: JiraConfiguration) => {
    if (onJiraConfigChange) {
      onJiraConfigChange(next);
    } else {
      setInternalConfig(next);
    }
  };

  const activeIssueTypeByActionId =
    issueTypeByActionId ?? internalIssueTypeByActionId;

  const setIssueTypeMap = (next: IssueTypeSelectionByActionId) => {
    if (onIssueTypeByActionIdChange) {
      onIssueTypeByActionIdChange(next);
    } else {
      setInternalIssueTypeByActionId(next);
    }
  };

  const updateIssueTypeForAction = (
    actionId: string,
    nextIssueTypeName: SelectableIssueTypeName,
  ) => {
    setIssueTypeMap({
      ...activeIssueTypeByActionId,
      [actionId]: nextIssueTypeName,
    });
  };

  const selectedBoard = activeConfig.board ?? null;
  const selectedProject = activeConfig.project ?? null;

  const {
    connection,
    isCheckingConnection,
    boards,
    isLoadingBoards,
    boardsError,
    retryBoards,
    associatedProjects,
    isLoadingBoardProjects,
    boardProjectsLoaded,
    boardProjectsError,
    retryBoardProjects,
    resolvedProject,
    issueTypes,
    isLoadingIssueTypes,
    issueTypesLoaded,
    issueTypesError,
    retryIssueTypes,
  } = useJiraConfigurationData({
    selectedBoard,
    selectedProject,
    initialConnection,
  });

  const { availableIssueTypes } = getAvailableExportIssueTypes(issueTypes);

  const isConnected = Boolean(connection?.connected);
  const workspaceName = isConnected
    ? connection?.instanceName || connection?.user?.displayName || 'Jira Cloud'
    : 'Not connected';

  const handleBoardChange = (boardId: string) => {
    const matchedBoard = boards.find((board) => board.id === boardId) ?? null;
    updateConfig({
      board: matchedBoard,
      project: null,
      issueType: null,
    });
  };

  const handleProjectChange = (projectKey: string) => {
    const matchedProject =
      associatedProjects.find((project) => project.key === projectKey) ?? null;
    updateConfig({
      board: selectedBoard,
      project: matchedProject,
      issueType: null,
    });
  };

  const activeActions = draft.actions.filter(
    (action) => action.reviewStatus !== 'rejected',
  );

  const resolveIssueTypeNameForAction = (
    action: EditableActionDraft,
  ): SelectableIssueTypeName =>
    resolveActionIssueTypeName(action, activeIssueTypeByActionId);

  const resolveIssueTypeIdForAction = (
    action: EditableActionDraft,
  ): string | null =>
    resolveExportIssueTypeId(
      resolveIssueTypeNameForAction(action),
      availableIssueTypes,
    );

  const {
    users: assignableUsers,
    isLoading: isLoadingAssignableUsers,
    loaded: assignableUsersLoaded,
    error: assignableUsersError,
    retry: retryAssignableUsers,
  } = useJiraAssignableUsers(resolvedProject?.key ?? null);

  // Project changed (or users loaded): a selected owner who cannot be assigned in
  // the destination project becomes Unassigned and is highlighted for re-selection.
  // Owners who remain assignable keep their selection.
  useEffect(() => {
    if (
      !resolvedProject ||
      !assignableUsersLoaded ||
      !onActionAssigneesChange
    ) {
      return;
    }
    const assignableIds = new Set(
      assignableUsers.map((user) => user.accountId),
    );
    const unavailable = draft.actions.filter(
      (action) =>
        action.assignee && !assignableIds.has(action.assignee.accountId),
    );
    if (unavailable.length === 0) {
      return;
    }

    // Syncs with the asynchronously loaded assignable users (external data).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnavailableAssigneeByActionId((prev) => {
      const next = { ...prev };
      unavailable.forEach((action) => {
        next[action.id] =
          `${action.assignee?.displayName ?? 'The selected user'} is not available in project ${resolvedProject.key}. Select an appropriate assignee.`;
      });
      return next;
    });
    onActionAssigneesChange(
      Object.fromEntries(unavailable.map((action) => [action.id, null])),
    );
  }, [
    assignableUsers,
    assignableUsersLoaded,
    draft.actions,
    onActionAssigneesChange,
    resolvedProject,
  ]);

  const readiness = validateJiraCreationReadiness({
    isConnected,
    selectedBoardId: selectedBoard?.id ?? null,
    destinationProject: resolvedProject,
    projects: associatedProjects,
    projectsLoaded: boardProjectsLoaded,
    issueTypes,
    issueTypesLoaded,
    issueTypeByActionId: activeIssueTypeByActionId,
    draft,
    analysisValidation: validation,
  });

  const totalIssues = activeActions.length;

  const orderedResults = activeActions
    .map((action) => ({
      action,
      result: resultsByActionId[action.id],
    }))
    .filter(
      (
        entry,
      ): entry is {
        action: EditableActionDraft;
        result: JiraIssueCreationItemResult;
      } => Boolean(entry.result),
    );

  const createdCount = orderedResults.filter(
    ({ result }) => result.status === 'created',
  ).length;
  const failedEntries = orderedResults.filter(
    ({ result }) => result.status === 'failed',
  );
  const failedCount = failedEntries.length;
  const allIssuesCreated =
    totalIssues > 0 && createdCount === totalIssues && failedCount === 0;

  const submitIssues = async (actionsToSubmit: EditableActionDraft[]) => {
    if (
      submittingRef.current ||
      !resolvedProject ||
      !readiness.isReady ||
      actionsToSubmit.length === 0
    ) {
      return;
    }

    const issuePayloads = actionsToSubmit.map((action) => {
      const issueTypeId = resolveIssueTypeIdForAction(action);
      return buildJiraIssuePayload(action, draft, issueTypeId ?? '');
    });

    if (issuePayloads.some((item) => !item.issueTypeId)) {
      return;
    }

    submittingRef.current = true;
    setIsCreating(true);
    setSubmittingCount(actionsToSubmit.length);

    try {
      const response = await createJiraIssues({
        projectKey: resolvedProject.key,
        issues: issuePayloads,
      });

      setResultsByActionId((prev) => {
        const next = { ...prev };
        response.results.forEach((item, idx) => {
          const targetId = item.clientId ?? actionsToSubmit[idx]?.id;
          if (targetId) {
            next[targetId] = item;
          }
        });
        return next;
      });
      setHasSubmitted(true);
    } catch (error: unknown) {
      const message = getRequestErrorMessage(error);
      setResultsByActionId((prev) => {
        const next = { ...prev };
        actionsToSubmit.forEach((action, index) => {
          next[action.id] = {
            index,
            clientId: action.id,
            summary: formatAiGeneratedJiraSummary(action.summary),
            status: 'failed',
            error: message,
          };
        });
        return next;
      });
      setHasSubmitted(true);
    } finally {
      submittingRef.current = false;
      setIsCreating(false);
      setSubmittingCount(0);
    }
  };

  const handleCreateAll = () => {
    const remainingActions = activeActions.filter(
      (action) => resultsByActionId[action.id]?.status !== 'created',
    );
    void submitIssues(remainingActions);
  };

  const handleRetryFailed = () => {
    const actionsToRetry = failedEntries.map(({ action }) => action);
    void submitIssues(actionsToRetry);
  };

  const selectedBoardValue =
    selectedBoard && boards.some((board) => board.id === selectedBoard.id)
      ? selectedBoard.id
      : '';

  const selectedProjectValue =
    resolvedProject &&
    associatedProjects.some((project) => project.key === resolvedProject.key)
      ? resolvedProject.key
      : '';

  const canCreateIssues =
    readiness.isReady &&
    issueTypesLoaded &&
    assignableUsersLoaded &&
    !isLoadingAssignableUsers &&
    totalIssues > 0 &&
    !isCreating &&
    !isLoadingBoards &&
    !isLoadingBoardProjects &&
    !isLoadingIssueTypes &&
    !allIssuesCreated;

  const outcomeSeverity =
    failedCount === 0 ? 'success' : createdCount > 0 ? 'warning' : 'error';

  const outcomeMessage =
    failedCount === 0
      ? `All ${createdCount} Jira ${createdCount === 1 ? 'issue was' : 'issues were'} created successfully.`
      : createdCount > 0
        ? `Created ${createdCount} of ${orderedResults.length} issues. ${failedCount} failed.`
        : `Failed to create ${failedCount} Jira ${failedCount === 1 ? 'issue' : 'issues'}.`;

  return (
    <Stack spacing={3}>
      <Heading
        variant="section"
        title="Create Jira Issues"
        subtitle="Select a Jira board, verify the destination project and issue types, and create your issues."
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
                Jira board
              </Typography>

              {isLoadingBoards ? (
                <Stack direction="row" spacing={1} alignItems="center">
                  <CircularProgress size={16} aria-label="Loading boards" />
                  <Typography variant="body2" color="text.secondary">
                    Loading Jira boards…
                  </Typography>
                </Stack>
              ) : boardsError ? (
                <Alert
                  severity="error"
                  action={
                    <Button size="small" color="inherit" onClick={retryBoards}>
                      Retry
                    </Button>
                  }
                >
                  {boardsError}
                </Alert>
              ) : boards.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No Jira boards available for this account.
                </Typography>
              ) : (
                <TextField
                  select
                  size="small"
                  fullWidth
                  label="Jira board"
                  disabled={isCreating}
                  value={selectedBoardValue}
                  onChange={(event) => handleBoardChange(event.target.value)}
                  inputProps={{ 'aria-label': 'Jira board' }}
                >
                  <MenuItem value="">
                    <em>Select a board…</em>
                  </MenuItem>
                  {boards.map((board) => (
                    <MenuItem key={board.id} value={board.id}>
                      {board.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}

              {selectedBoard && (
                <>
                  {isLoadingBoardProjects ? (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <CircularProgress
                        size={16}
                        aria-label="Loading board projects"
                      />
                      <Typography variant="body2" color="text.secondary">
                        Loading board projects…
                      </Typography>
                    </Stack>
                  ) : boardProjectsError ? (
                    <Alert
                      severity="error"
                      action={
                        <Button
                          size="small"
                          color="inherit"
                          onClick={retryBoardProjects}
                        >
                          Retry
                        </Button>
                      }
                    >
                      {boardProjectsError}
                    </Alert>
                  ) : associatedProjects.length > 1 ? (
                    <TextField
                      select
                      size="small"
                      fullWidth
                      label="Destination project"
                      disabled={isCreating}
                      value={selectedProjectValue}
                      onChange={(event) =>
                        handleProjectChange(event.target.value)
                      }
                      inputProps={{ 'aria-label': 'Destination project' }}
                    >
                      <MenuItem value="">
                        <em>Select a project…</em>
                      </MenuItem>
                      {associatedProjects.map((project) => (
                        <MenuItem key={project.id} value={project.key}>
                          {project.key} — {project.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  ) : associatedProjects.length === 1 ? (
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Destination project
                      </Typography>
                      <Typography variant="body2" fontWeight={500}>
                        {associatedProjects[0].key} —{' '}
                        {associatedProjects[0].name}
                      </Typography>
                    </Box>
                  ) : boardProjectsLoaded ? (
                    <Typography variant="body2" color="text.secondary">
                      No Jira projects are associated with this board.
                    </Typography>
                  ) : null}
                </>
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

      {issueTypesError && (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={retryIssueTypes}>
              Retry
            </Button>
          }
        >
          {issueTypesError}
        </Alert>
      )}

      {assignableUsersError && Boolean(resolvedProject) && (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={retryAssignableUsers}>
              Retry
            </Button>
          }
        >
          {assignableUsersError}
        </Alert>
      )}

      {!issueTypesError &&
        Boolean(resolvedProject) &&
        issueTypesLoaded &&
        availableIssueTypes.length === 0 && (
          <Alert severity="error">
            No creatable issue types are available for this Jira project.
          </Alert>
        )}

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
              {(isLoadingBoardProjects || isLoadingIssueTypes) && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <CircularProgress
                    size={16}
                    aria-label="Loading issue types"
                  />
                  <Typography variant="body2" color="text.secondary">
                    Loading issue types…
                  </Typography>
                </Stack>
              )}
            </Stack>

            {activeActions.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No issues to create.
              </Typography>
            ) : (
              <Stack divider={<Divider flexItem />} spacing={2}>
                {activeActions.map((issue) => {
                  const title = issue.summary.trim() || 'Untitled issue';
                  const formattedSummary = issue.summary.trim()
                    ? formatAiGeneratedJiraSummary(issue.summary)
                    : 'Untitled issue';
                  const descriptionAdf = buildJiraIssueDescription(
                    issue,
                    draft,
                  );
                  const selectedTypeName = resolveIssueTypeNameForAction(issue);
                  // Options come only from the selected project's API response.
                  // Until that response is loaded there is nothing to choose
                  // from, so the select just displays the Action's current type.
                  const hasProjectTypes =
                    Boolean(resolvedProject) &&
                    issueTypesLoaded &&
                    issueTypes.length > 0;
                  const hasUnavailableSelection =
                    hasProjectTypes &&
                    resolveIssueTypeIdForAction(issue) === null;
                  const selectValue = hasUnavailableSelection
                    ? ''
                    : selectedTypeName;

                  return (
                    <Stack key={issue.id} spacing={1.5}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        justifyContent="space-between"
                        alignItems={{ xs: 'stretch', sm: 'center' }}
                        spacing={1.5}
                      >
                        <Stack
                          direction="row"
                          spacing={1.5}
                          alignItems="center"
                          sx={{ minWidth: 0 }}
                        >
                          <IssueTypeBadge
                            type={selectedTypeName}
                            sx={{ flexShrink: 0 }}
                          />
                          <Typography variant="body1" fontWeight={500}>
                            {formattedSummary}
                          </Typography>
                        </Stack>
                        <TextField
                          select
                          size="small"
                          label="Issue type"
                          disabled={
                            isCreating ||
                            isLoadingBoardProjects ||
                            isLoadingIssueTypes ||
                            !hasProjectTypes
                          }
                          value={selectValue}
                          error={hasUnavailableSelection}
                          helperText={
                            hasUnavailableSelection
                              ? `"${selectedTypeName}" is not available in this project. Select an available issue type.`
                              : undefined
                          }
                          onChange={(event) =>
                            updateIssueTypeForAction(
                              issue.id,
                              event.target.value as SelectableIssueTypeName,
                            )
                          }
                          inputProps={{
                            'aria-label': `Issue type for ${title}`,
                          }}
                          sx={{ minWidth: { xs: '100%', sm: 180 } }}
                        >
                          {hasProjectTypes ? (
                            [
                              ...(hasUnavailableSelection
                                ? [
                                    <MenuItem
                                      key="__placeholder__"
                                      value=""
                                      disabled
                                    >
                                      <em>Select an issue type…</em>
                                    </MenuItem>,
                                  ]
                                : []),
                              ...issueTypes.map((item) => {
                                const selectableName =
                                  getSelectableIssueTypeName(item);
                                return (
                                  <MenuItem
                                    key={item.id}
                                    value={selectableName ?? item.id}
                                    disabled={selectableName === null}
                                  >
                                    <Stack
                                      direction="row"
                                      spacing={1}
                                      alignItems="center"
                                    >
                                      {selectableName && (
                                        <IssueTypeIcon type={selectableName} />
                                      )}
                                      <span>{item.name}</span>
                                    </Stack>
                                  </MenuItem>
                                );
                              }),
                            ]
                          ) : (
                            <MenuItem value={selectedTypeName} disabled>
                              <Stack
                                direction="row"
                                spacing={1}
                                alignItems="center"
                              >
                                <IssueTypeIcon type={selectedTypeName} />
                                <span>{selectedTypeName}</span>
                              </Stack>
                            </MenuItem>
                          )}
                        </TextField>
                      </Stack>
                      <AdfDescriptionPreview document={descriptionAdf} />
                      <AssigneeSelect
                        id={`export-action-${issue.id}-assignee`}
                        value={issue.assignee}
                        users={assignableUsers}
                        candidates={issue.assigneeCandidates.filter((user) =>
                          assignableUsers.some(
                            (item) => item.accountId === user.accountId,
                          ),
                        )}
                        disabled={
                          isCreating ||
                          isLoadingAssignableUsers ||
                          !assignableUsersLoaded ||
                          !onActionAssigneesChange
                        }
                        warning={unavailableAssigneeByActionId[issue.id]}
                        ariaLabel={`Owner for ${title}`}
                        onChange={(assignee) => {
                          setUnavailableAssigneeByActionId((prev) =>
                            Object.fromEntries(
                              Object.entries(prev).filter(
                                ([actionId]) => actionId !== issue.id,
                              ),
                            ),
                          );
                          onActionAssigneesChange?.({ [issue.id]: assignee });
                        }}
                      />
                      <DueDatePicker
                        id={`export-action-${issue.id}-dueDate`}
                        value={issue.dueDate}
                        transcriptText={issue.dueDateText}
                        disabled={isCreating || !onActionDueDateChange}
                        ariaLabel={`Due date for ${title}`}
                        onChange={(dueDate) =>
                          onActionDueDateChange?.(issue.id, dueDate)
                        }
                      />
                    </Stack>
                  );
                })}
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>

      <WizardActionBar>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent={onBack ? 'space-between' : 'flex-end'}
        >
          {onBack && (
            <Button variant="outlined" onClick={onBack} disabled={isCreating}>
              Back
            </Button>
          )}
          <Button
            variant="contained"
            onClick={handleCreateAll}
            disabled={!canCreateIssues}
            loading={isCreating}
          >
            Create Jira Issues
          </Button>
        </Stack>
      </WizardActionBar>

      {isCreating && (
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="body2" fontWeight={500}>
                Creating {submittingCount} Jira{' '}
                {submittingCount === 1 ? 'issue' : 'issues'}…
              </Typography>
              <LinearProgress aria-label="Creating Jira issues" />
            </Stack>
          </CardContent>
        </Card>
      )}

      {hasSubmitted && orderedResults.length > 0 && (
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={2}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={1}
              >
                <Typography variant="subtitle1" fontWeight={600}>
                  Creation results
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Chip
                    size="small"
                    color="success"
                    variant="outlined"
                    label={`Created: ${createdCount}`}
                  />
                  <Chip
                    size="small"
                    color={failedCount > 0 ? 'error' : 'default'}
                    variant="outlined"
                    label={`Failed: ${failedCount}`}
                  />
                </Stack>
              </Stack>

              <Alert severity={outcomeSeverity}>{outcomeMessage}</Alert>

              <Stack divider={<Divider flexItem />} spacing={1.5}>
                {orderedResults.map(({ action, result }) => (
                  <Stack key={action.id} spacing={0.5}>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      spacing={1}
                    >
                      <Typography variant="body1" fontWeight={500}>
                        {action.summary.trim() || 'Untitled issue'}
                      </Typography>
                      <Stack direction="row" spacing={1} alignItems="center">
                        {result.status === 'created' &&
                          result.key &&
                          result.url && (
                            <Link
                              href={result.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              underline="hover"
                              sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 0.5,
                                fontWeight: 600,
                              }}
                            >
                              {result.key}
                              <OpenInNewIcon sx={{ fontSize: 14 }} />
                            </Link>
                          )}
                        {result.status === 'created' ? (
                          <Chip
                            size="small"
                            color="success"
                            icon={<CheckCircleOutlineIcon />}
                            label="Created"
                          />
                        ) : (
                          <Chip
                            size="small"
                            color="error"
                            icon={<ErrorOutlineIcon />}
                            label="Failed"
                          />
                        )}
                      </Stack>
                    </Stack>
                    {result.status === 'created' && result.warning && (
                      <Typography variant="body2" color="warning.main">
                        {result.warning}
                      </Typography>
                    )}
                    {result.status === 'failed' && result.error && (
                      <Typography variant="body2" color="error.main">
                        {result.error}
                      </Typography>
                    )}
                  </Stack>
                ))}
              </Stack>

              {failedCount > 0 && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    variant="outlined"
                    color="primary"
                    onClick={handleRetryFailed}
                    disabled={isCreating || !readiness.isReady}
                    loading={isCreating}
                  >
                    Retry Failed Issues ({failedCount})
                  </Button>
                </Box>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
};
