import type { KeyboardEvent } from 'react';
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
  /** Called when a selectable step icon/label is activated. */
  onStepSelect?: (stepIndex: number) => void;
  /** Whether a step can be navigated to from the current state. */
  isStepSelectable?: (stepIndex: number) => boolean;
}

export const WizardStepper = ({
  activeStep,
  onStepSelect,
  isStepSelectable,
}: WizardStepperProps) => {
  const canSelect = (index: number): boolean =>
    Boolean(onStepSelect) &&
    index !== activeStep &&
    (isStepSelectable ? isStepSelectable(index) : true);

  const getInteractiveProps = (index: number) => {
    if (!onStepSelect || !canSelect(index)) {
      return {};
    }

    return {
      role: 'button',
      tabIndex: 0,
      'aria-label': `Go to step ${index + 1}: ${WIZARD_STEPS[index]}`,
      onClick: () => onStepSelect(index),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onStepSelect(index);
        }
      },
      sx: { cursor: 'pointer' },
    };
  };

  return (
    <Box sx={{ width: '100%', mb: { xs: 3, sm: 4 } }}>
      <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
        <Stepper activeStep={activeStep} alternativeLabel>
          {WIZARD_STEPS.map((label, index) => (
            <Step key={label}>
              <StepLabel {...getInteractiveProps(index)}>{label}</StepLabel>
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
};
