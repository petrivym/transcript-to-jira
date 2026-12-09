import { useState } from 'react';
import { Box, Button, Container, Heading, Stack } from '@eleks-ui/components';
import { WIZARD_STEPS } from '../../constants/transcript';
import { createEmptyTranscript } from '../../helpers/createEmptyTranscript';
import { isTranscriptReady } from '../../helpers/isTranscriptReady';
import type { TranscriptData } from '../../types/transcript';
import { TranscriptStep } from '../TranscriptStep/TranscriptStep';
import { WizardPlaceholder } from '../WizardPlaceholder/WizardPlaceholder';
import { WizardStepper } from '../WizardStepper/WizardStepper';

export const MeetingWizard = () => {
  const [activeStep, setActiveStep] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptData>(
    createEmptyTranscript,
  );

  const canGoNext =
    activeStep === 0
      ? isTranscriptReady(transcript)
      : activeStep < WIZARD_STEPS.length - 1;

  const handleNext = () => {
    if (!canGoNext) {
      return;
    }
    setActiveStep((prev) => Math.min(prev + 1, WIZARD_STEPS.length - 1));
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

      <Box sx={{ minHeight: 320 }}>
        {activeStep === 0 && (
          <TranscriptStep transcript={transcript} onChange={setTranscript} />
        )}
        {activeStep === 1 && <WizardPlaceholder title="Review outcomes" />}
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
          disabled={activeStep === 0}
        >
          Back
        </Button>
        {activeStep < WIZARD_STEPS.length - 1 && (
          <Button
            variant="contained"
            onClick={handleNext}
            disabled={!canGoNext}
          >
            Next
          </Button>
        )}
      </Stack>
    </Container>
  );
};
