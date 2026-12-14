import { useState } from 'react';
import {
  Alert,
  Backdrop,
  Box,
  Button,
  CircularProgress,
  Container,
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
} from '../../../../shared/services';
import { WIZARD_STEPS } from '../../constants/transcript';
import { createEmptyTranscript } from '../../helpers/createEmptyTranscript';
import { createMeetingAnalysisDraft } from '../../helpers/createMeetingAnalysisDraft';
import { getActiveMeetingDraft } from '../../helpers/getActiveMeetingDraft';
import { isMeetingDraftReady } from '../../helpers/isMeetingDraftReady';
import { isTranscriptReady } from '../../helpers/isTranscriptReady';
import type {
  ActiveMeetingDraft,
  AnalysisValidation,
  MeetingAnalysisDraft,
} from '../../types/meetingDraft';
import type { TranscriptData } from '../../types/transcript';
import { AnalyzeErrorAlert } from '../AnalyzeErrorAlert/AnalyzeErrorAlert';
import { ReviewMeetingStep } from '../ReviewMeetingStep/ReviewMeetingStep';
import { TranscriptStep } from '../TranscriptStep/TranscriptStep';
import { WizardPlaceholder } from '../WizardPlaceholder/WizardPlaceholder';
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
  const [activeMeetingDraft, setActiveMeetingDraft] =
    useState<ActiveMeetingDraft | null>(null);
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
  const [showFieldErrors, setShowFieldErrors] = useState(false);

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

  const handleNext = async () => {
    if (activeStep === 1) {
      if (!meetingDraft || !canGoNextFromStep1) {
        setShowFieldErrors(true);
        return;
      }
      setActiveMeetingDraft(getActiveMeetingDraft(meetingDraft));
      setActiveStep(2);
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
      setActiveMeetingDraft(null);
      setAnalysisValidation(result.validation);
      setAnalysisUsage(result.usage);
      setAnalysisCost(result.cost);
      setAnalysisModelInfo(result.modelInfo ?? null);
      setShowFieldErrors(false);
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
    setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  const themeToggleLabel =
    mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, sm: 5 } }}>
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

      <WizardStepper activeStep={activeStep} />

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
              showFieldErrors={showFieldErrors}
              onChange={setMeetingDraft}
            />
          )}
        {activeStep === 2 && (
          <WizardPlaceholder
            title="Export results"
            description={
              activeMeetingDraft
                ? `Ready to export ${activeMeetingDraft.actions.length} actions, ${activeMeetingDraft.decisions.length} decisions, ${activeMeetingDraft.risks.length} risks, and ${activeMeetingDraft.openQuestions.length} open questions.`
                : undefined
            }
          />
        )}
      </Box>

      <Stack
        direction="row"
        spacing={2}
        justifyContent="space-between"
        sx={{ mt: 4 }}
      >
        <Button
          variant="outlined"
          onClick={handleBack}
          disabled={activeStep === 0 || isSubmitting}
        >
          Back
        </Button>
        {activeStep < WIZARD_STEPS.length - 1 && (
          <Button
            variant="contained"
            onClick={() => {
              void handleNext();
            }}
            disabled={
              activeStep === 0
                ? !canGoNextFromStep0
                : activeStep === 1
                  ? false
                  : !canGoNext
            }
            loading={isSubmitting}
          >
            Next
          </Button>
        )}
      </Stack>
    </Container>
  );
};
