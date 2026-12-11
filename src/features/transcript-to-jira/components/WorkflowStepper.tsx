import { Box, Step, StepLabel, Stepper } from '@eleks-ui/components'
import { WORKFLOW_STEPS } from '../types/workflow.types'

export interface WorkflowStepperProps {
  readonly activeStep: number
}

export function WorkflowStepper({ activeStep }: WorkflowStepperProps) {
  return (
    <Box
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
      <Stepper activeStep={activeStep}>
        {WORKFLOW_STEPS.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>
    </Box>
  )
}
