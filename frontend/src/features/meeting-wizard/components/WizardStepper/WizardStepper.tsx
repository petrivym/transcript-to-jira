import {
  Box,
  MobileStepper,
  Step,
  StepLabel,
  Stepper,
  Typography,
} from '@eleks-ui/components';
import { WIZARD_STEPS } from '../../constants/transcript';

interface WizardStepperProps {
  activeStep: number;
}

export const WizardStepper = ({ activeStep }: WizardStepperProps) => (
  <Box sx={{ width: '100%', mb: { xs: 3, sm: 4 } }}>
    <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
      <Stepper activeStep={activeStep} alternativeLabel>
        {WIZARD_STEPS.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>
    </Box>

    <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
      <MobileStepper
        variant="text"
        steps={WIZARD_STEPS.length}
        position="static"
        activeStep={activeStep}
        nextButton={<span />}
        backButton={<span />}
        sx={{ bgcolor: 'transparent', justifyContent: 'center' }}
      />
      <Typography variant="subtitle1" sx={{ mt: 1, textAlign: 'center' }}>
        {WIZARD_STEPS[activeStep]}
      </Typography>
    </Box>
  </Box>
);
