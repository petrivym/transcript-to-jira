import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Container,
  Heading,
  Stack,
} from '@eleks-ui/components';
import { ApiError, type ClaudeCostEstimate, type ClaudeUsageStats } from '../../../../shared/api';
import {
  analyzeTranscriptFile,
  analyzeTranscriptText,
} from '../../../../shared/services';
import { WIZARD_STEPS } from '../../constants/transcript';
import { createEmptyTranscript } from '../../helpers/createEmptyTranscript';
import { createTicketDraftFromAnalysis } from '../../helpers/createTicketDraft';
import { isTicketDraftReady } from '../../helpers/isTicketDraftReady';
import { isTranscriptReady } from '../../helpers/isTranscriptReady';
import type { AnalysisValidation, TicketDraft } from '../../types/ticketDraft';
import type { TranscriptData } from '../../types/transcript';
import { ReviewTicketStep } from '../ReviewTicketStep/ReviewTicketStep';
import { TranscriptStep } from '../TranscriptStep/TranscriptStep';
import { WizardPlaceholder } from '../WizardPlaceholder/WizardPlaceholder';
import { WizardStepper } from '../WizardStepper/WizardStepper';

export const MeetingWizard = () => {
  const [activeStep, setActiveStep] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptData>(
    createEmptyTranscript,
  );
  const [ticketDraft, setTicketDraft] = useState<TicketDraft | null>(null);
  const [analysisValidation, setAnalysisValidation] =
    useState<AnalysisValidation | null>(null);
  const [analysisUsage, setAnalysisUsage] = useState<ClaudeUsageStats | null>(
    null,
  );
  const [analysisCost, setAnalysisCost] = useState<ClaudeCostEstimate | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showFieldErrors, setShowFieldErrors] = useState(false);

  const canGoNextFromStep0 =
    isTranscriptReady(transcript) && !isSubmitting;
  const canGoNextFromStep1 = isTicketDraftReady(
    ticketDraft,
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
      if (!canGoNextFromStep1) {
        setShowFieldErrors(true);
        return;
      }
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
      setTicketDraft(createTicketDraftFromAnalysis(result.analysis));
      setAnalysisValidation(result.validation);
      setAnalysisUsage(result.usage);
      setAnalysisCost(result.cost);
      setShowFieldErrors(false);
      setActiveStep(1);
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Failed to submit transcript. Please try again.';
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, sm: 5 } }}>
      <Heading
        variant="page"
        title="Meeting-to-Action Tracker"
        subtitle="Turn meeting transcripts into actionable outcomes."
        divider
        sx={{ mb: 3 }}
      />

      <WizardStepper activeStep={activeStep} />

      {activeStep === 0 && submitError && (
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
          ticketDraft &&
          analysisValidation &&
          analysisUsage &&
          analysisCost && (
            <ReviewTicketStep
              draft={ticketDraft}
              validation={analysisValidation}
              usage={analysisUsage}
              cost={analysisCost}
              showFieldErrors={showFieldErrors}
              onChange={setTicketDraft}
            />
          )}
        {activeStep === 2 && <WizardPlaceholder title="Export results" />}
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
