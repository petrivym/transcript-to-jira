import { Alert, Box, Button } from '@eleks-ui/components'
import { stepVisitCopy } from '../utils/workflowNavigation'
import type { WorkflowStepIndex } from '../types/workflow.types'

export interface WorkflowStepNoticeProps {
  readonly displayedStep: WorkflowStepIndex
  readonly liveStepIndex: WorkflowStepIndex
  readonly onReturn: () => void
}

export function WorkflowStepNotice({
  displayedStep,
  liveStepIndex,
  onReturn,
}: WorkflowStepNoticeProps) {
  const copy = stepVisitCopy(displayedStep, liveStepIndex)
  if (!copy) {
    return null
  }

  return (
    <Alert severity="info" role="status" title={copy.title}>
      {copy.body}
      <Box sx={{ mt: 1.5 }}>
        <Button variant="outlined" size="small" onClick={onReturn}>
          {copy.returnLabel}
        </Button>
      </Box>
    </Alert>
  )
}
