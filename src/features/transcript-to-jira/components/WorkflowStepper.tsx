import { Box, Step, StepButton, StepLabel, Stepper } from '@eleks-ui/components'
import { WORKFLOW_STEPS } from '../types/workflow.types'
import { isStepCompleted, isStepNavigable, stepButtonName } from '../utils/workflowNavigation'

export interface WorkflowStepperProps {
  readonly activeStep: number
  readonly furthestStep: number
  readonly navigationLocked: boolean
  readonly onSelectStep: (stepIndex: number) => void
}

export function WorkflowStepper({
  activeStep,
  furthestStep,
  navigationLocked,
  onSelectStep,
}: WorkflowStepperProps) {
  return (
    <Box
      component="nav"
      aria-label="Workflow progress"
      sx={{
        py: 2,
        px: 2,
        bgcolor: 'background.paper',
        borderRadius: 1,
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Stepper
        nonLinear
        activeStep={activeStep}
        component="ol"
        sx={{ listStyle: 'none', m: 0, p: 0 }}
      >
        {WORKFLOW_STEPS.map((label, index) => {
          const completed = isStepCompleted(index, activeStep, furthestStep)
          const navigable = isStepNavigable(index, activeStep, furthestStep, navigationLocked)
          const upcoming = index > furthestStep

          return (
            <Step
              key={label}
              component="li"
              completed={completed}
              disabled={upcoming}
              aria-current={index === activeStep ? 'step' : undefined}
              aria-disabled={upcoming ? true : undefined}
            >
              {navigable ? (
                <StepButton
                  aria-label={stepButtonName(index, activeStep, label)}
                  onClick={() => onSelectStep(index)}
                  sx={{
                    '&:hover .MuiStepLabel-label, &:focus-visible .MuiStepLabel-label': {
                      textDecoration: 'underline',
                      textUnderlineOffset: '0.2em',
                    },
                  }}
                >
                  {label}
                </StepButton>
              ) : (
                <StepLabel>{label}</StepLabel>
              )}
            </Step>
          )
        })}
      </Stepper>
    </Box>
  )
}
