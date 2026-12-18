import { useState } from 'react';
import {
  Alert,
  Backdrop,
  Box,
  Button,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Heading,
  IconButton,
  Stack,
  Typography,
} from '@eleks-ui/components';
import { useEleksUITheme } from '@eleks-ui/theme';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import {
  ApiError,
  type ClaudeCostEstimate,
  type ClaudeModelInfo,
  type ClaudeUsageStats,
} from '../../../../shared/api';
import {
  analyzeTranscriptFile,
  analyzeTranscriptText,
  type JiraConfiguration,
} from '../../../../shared/services';
import { WIZARD_ACTION_BAR_CLEARANCE } from '../../constants/wizardActionBar';
import { WIZARD_STEPS } from '../../constants/transcript';
import { createEmptyTranscript } from '../../helpers/createEmptyTranscript';
import { createMeetingAnalysisDraft } from '../../helpers/createMeetingAnalysisDraft';
import { getActiveMeetingDraft } from '../../helpers/getActiveMeetingDraft';
import { isMeetingDraftReady } from '../../helpers/isMeetingDraftReady';
import { isTranscriptReady } from '../../helpers/isTranscriptReady';
import type { IssueTypeSelectionByActionId } from '../../helpers/validateJiraCreationReadiness';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
  MeetingAnalysisDraft,
} from '../../types/meetingDraft';
import type { TranscriptData } from '../../types/transcript';
import { AnalyzeErrorAlert } from '../AnalyzeErrorAlert/AnalyzeErrorAlert';
import { ExportResultsStep } from '../ExportResultsStep/ExportResultsStep';
import { ReviewMeetingStep } from '../ReviewMeetingStep/ReviewMeetingStep';
import { TranscriptStep } from '../TranscriptStep/TranscriptStep';
import { WizardActionBar } from '../WizardActionBar/WizardActionBar';
import { WizardStepper } from '../WizardStepper/WizardStepper';

export const MeetingWizard = () => {
  const { mode, toggleTheme } = useEleksUITheme();
  const [activeStep, setActiveStep] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptData>(
    createEmptyTranscript,
  );
  const [meetingDraft, setMeetingDraft] = useState<MeetingAnalysisDraft | null>(
    null,
  );
  const activeMeetingDraft: ActiveMeetingDraft | null = meetingDraft
    ? getActiveMeetingDraft(meetingDraft)
    : null;
  const [analysisValidation, setAnalysisValidation] =
    useState<AnalysisValidation | null>(null);
  const [analysisUsage, setAnalysisUsage] = useState<ClaudeUsageStats | null>(
    null,
  );
  const [analysisCost, setAnalysisCost] = useState<ClaudeCostEstimate | null>(
    null,
  );
  const [analysisModelInfo, setAnalysisModelInfo] =
    useState<ClaudeModelInfo | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ApiError | string | null>(
    null,
  );
  const [confirmDeployOpen, setConfirmDeployOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [jiraConfig, setJiraConfig] = useState<JiraConfiguration>({
    board: null,
    project: null,
    issueType: null,
  });
  const [issueTypeByActionId, setIssueTypeByActionId] =
    useState<IssueTypeSelectionByActionId>({});

  const canGoNextFromStep0 = isTranscriptReady(transcript) && !isSubmitting;
  const canGoNextFromStep1 = isMeetingDraftReady(
    meetingDraft,
    analysisValidation,
  );

  const canGoNext =
    activeStep === 0
      ? canGoNextFromStep0
      : activeStep === 1
        ? canGoNextFromStep1
        : activeStep < WIZARD_STEPS.length - 1;

  const goToDeployStage = () => {
    if (!meetingDraft || !canGoNextFromStep1) {
      setConfirmDeployOpen(false);
      return;
    }

    setConfirmDeployOpen(false);
    setActiveStep(2);
  };

  const handleNext = async () => {
    if (activeStep === 1) {
      if (!meetingDraft || !canGoNextFromStep1) {
        return;
      }
      setConfirmDeployOpen(true);
      return;
    }

    if (activeStep !== 0) {
      return;
    }

    if (!isTranscriptReady(transcript) || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const result =
        transcript.source === 'file' && transcript.file
          ? await analyzeTranscriptFile(transcript.file)
          : await analyzeTranscriptText(transcript.manualText);

      setTranscript((prev) => ({
        ...prev,
        content: result.transcript,
      }));
      setMeetingDraft(createMeetingAnalysisDraft(result.analysis));
      setAnalysisValidation(result.validation);
      setAnalysisUsage(result.usage);
      setAnalysisCost(result.cost);
      setAnalysisModelInfo(result.modelInfo ?? null);
      setActiveStep(1);
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error);
      } else {
        setSubmitError('Failed to submit transcript. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    // Leaving Review outcomes for the Transcript step discards the results, so
    // confirm first (same dialog as the stepper's Transcript step).
    if (activeStep === 1) {
      setConfirmResetOpen(true);
      return;
    }
    setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  /**
   * Which steps the stepper may jump to from the current step:
   * - Transcript: from Review / Export, after a confirmation (results are discarded).
   * - Review outcomes: back from Export; forward from Transcript is not offered
   *   because the transcript may have changed and needs a new analysis (Next).
   * - Export results: forward from Review only when it is ready, via the same
   *   confirmation as the Next button.
   */
  const isStepSelectable = (stepIndex: number): boolean => {
    if (isSubmitting || stepIndex === activeStep) {
      return false;
    }
    if (stepIndex === 0) {
      return activeStep > 0;
    }
    if (stepIndex === 1) {
      return activeStep === 2 && meetingDraft !== null;
    }
    return activeStep === 1 && canGoNextFromStep1;
  };

  const handleStepSelect = (stepIndex: number) => {
    if (!isStepSelectable(stepIndex)) {
      return;
    }
    if (stepIndex === 0) {
      setConfirmResetOpen(true);
      return;
    }
    if (stepIndex === 1) {
      setActiveStep(1);
      return;
    }
    setConfirmDeployOpen(true);
  };

  const resetResultsAndGoToTranscript = () => {
    setConfirmResetOpen(false);
    setMeetingDraft(null);
    setAnalysisValidation(null);
    setAnalysisUsage(null);
    setAnalysisCost(null);
    setAnalysisModelInfo(null);
    setJiraConfig({ board: null, project: null, issueType: null });
    setIssueTypeByActionId({});
    setSubmitError(null);
    setActiveStep(0);
  };

  const themeToggleLabel =
    mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <Container
      maxWidth="md"
      sx={{
        pt: { xs: 3, sm: 5 },
        pb: WIZARD_ACTION_BAR_CLEARANCE,
      }}
    >
      {isSubmitting && (
        <Backdrop
          open
          sx={{
            color: 'common.white',
            zIndex: (theme) => theme.zIndex.modal + 1,
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <CircularProgress color="inherit" aria-label="Analyzing transcript" />
          <Typography variant="body1" component="p">
            Analyzing transcript…
          </Typography>
        </Backdrop>
      )}

      <Heading
        variant="page"
        title="Meeting-to-Action Tracker"
        subtitle="Turn meeting transcripts into actionable outcomes."
        divider
        sx={{ mb: 3 }}
        actions={
          <IconButton
            aria-label={themeToggleLabel}
            onClick={toggleTheme}
            color="inherit"
          >
            {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
          </IconButton>
        }
      />

      <WizardStepper
        activeStep={activeStep}
        onStepSelect={handleStepSelect}
        isStepSelectable={isStepSelectable}
      />

      {activeStep === 0 && submitError instanceof ApiError && (
        <AnalyzeErrorAlert
          error={submitError}
          onClose={() => setSubmitError(null)}
        />
      )}
      {activeStep === 0 && typeof submitError === 'string' && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          onClose={() => setSubmitError(null)}
        >
          {submitError}
        </Alert>
      )}

      <Box sx={{ minHeight: 320 }}>
        {activeStep === 0 && (
          <TranscriptStep
            transcript={transcript}
            onChange={(next) => {
              setSubmitError(null);
              setTranscript(next);
            }}
          />
        )}
        {activeStep === 1 &&
          meetingDraft &&
          analysisValidation &&
          analysisUsage &&
          analysisCost && (
            <ReviewMeetingStep
              draft={meetingDraft}
              validation={analysisValidation}
              usage={analysisUsage}
              cost={analysisCost}
              modelInfo={analysisModelInfo ?? undefined}
              onChange={setMeetingDraft}
            />
          )}
        {activeStep === 2 && activeMeetingDraft && (
          <ExportResultsStep
            draft={activeMeetingDraft}
            validation={analysisValidation}
            jiraConfig={jiraConfig}
            onJiraConfigChange={setJiraConfig}
            issueTypeByActionId={issueTypeByActionId}
            onIssueTypeByActionIdChange={setIssueTypeByActionId}
            onActionDueDateChange={(actionId, dueDate) =>
              setMeetingDraft((current) =>
                current
                  ? {
                      ...current,
                      actions: current.actions.map((action) =>
                        action.id === actionId
                          ? { ...action, dueDate }
                          : action,
                      ),
                    }
                  : current,
              )
            }
            onActionAssigneesChange={(updates) =>
              setMeetingDraft((current) =>
                current
                  ? {
                      ...current,
                      actions: current.actions.map((action) =>
                        Object.prototype.hasOwnProperty.call(updates, action.id)
                          ? {
                              ...action,
                              assignee: updates[action.id],
                              assigneeCandidates: [],
                            }
                          : action,
                      ),
                    }
                  : current,
              )
            }
            onBack={handleBack}
          />
        )}
      </Box>

      {/* On the last step, Back is rendered next to "Create Jira Issues" inside the step. */}
      {activeStep < WIZARD_STEPS.length - 1 && (
        <WizardActionBar>
          <Stack direction="row" spacing={2} justifyContent="space-between">
            <Button
              variant="outlined"
              onClick={handleBack}
              disabled={activeStep === 0 || isSubmitting}
            >
              Back
            </Button>
            <Button
              variant="contained"
              onClick={() => {
                void handleNext();
              }}
              disabled={
                activeStep === 0
                  ? !canGoNextFromStep0
                  : activeStep === 1
                    ? !canGoNextFromStep1
                    : !canGoNext
              }
              loading={isSubmitting}
            >
              Next
            </Button>
          </Stack>
        </WizardActionBar>
      )}

      <Dialog
        open={confirmDeployOpen}
        onClose={() => setConfirmDeployOpen(false)}
        transitionDuration={0}
        aria-labelledby="confirm-deploy-title"
        aria-describedby="confirm-deploy-description"
      >
        <DialogTitle id="confirm-deploy-title">
          Move to deploy stage?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-deploy-description">
            Are you sure you want to move to the deploy stage?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            onClick={() => setConfirmDeployOpen(false)}
          >
            Cancel
          </Button>
          <Button variant="contained" onClick={goToDeployStage} autoFocus>
            Continue
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        transitionDuration={0}
        aria-labelledby="confirm-reset-title"
        aria-describedby="confirm-reset-description"
      >
        <DialogTitle id="confirm-reset-title">
          Return to the Transcript step?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-reset-description">
            You will lose your results. The analysis, your edits on the Review
            step and your Jira export selections will be discarded. The
            transcript itself is kept.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={() => setConfirmResetOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={resetResultsAndGoToTranscript}
            autoFocus
          >
            Discard and go back
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};
