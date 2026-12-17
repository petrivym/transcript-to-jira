import {
  WORKFLOW_STEPS,
  WorkflowStepIndex,
  assertNever,
  isWorkflowStepIndex,
  type WorkflowPhase,
  type WorkflowStepIndex as WorkflowStepIndexValue,
} from '../types/workflow.types'

/**
 * Stepper rules:
 * - A step opens only after the user has reached it.
 * - The step currently on screen is not a button.
 * - Parsing or creating locks every step.
 * - Opening an earlier step keeps later results until the user replaces or discards them.
 */

export function liveStepIndexForPhase(phase: WorkflowPhase): WorkflowStepIndexValue {
  switch (phase.status) {
    case 'idle':
    case 'parsing':
      return WorkflowStepIndex.Input
    case 'review':
    case 'creating':
      return WorkflowStepIndex.Review
    case 'completed':
      return WorkflowStepIndex.Created
    case 'error':
      return phase.stage === 'parse' ? WorkflowStepIndex.Input : WorkflowStepIndex.Review
    default:
      return assertNever(phase)
  }
}

export function furthestReachableStep(
  phase: WorkflowPhase,
  hasSavedReview: boolean,
  hasCreatedTickets = false,
): WorkflowStepIndexValue {
  if (hasCreatedTickets && phase.status !== 'parsing') {
    return WorkflowStepIndex.Created
  }
  const live = liveStepIndexForPhase(phase)
  if (live === WorkflowStepIndex.Input && hasSavedReview) {
    return WorkflowStepIndex.Review
  }
  return live
}

export function resolveDisplayedStep(
  viewedStep: WorkflowStepIndexValue | null,
  liveStepIndex: WorkflowStepIndexValue,
  furthestStep: WorkflowStepIndexValue,
): WorkflowStepIndexValue {
  if (viewedStep === null || viewedStep > furthestStep) {
    return liveStepIndex
  }
  return viewedStep
}

export function isStepCompleted(
  index: number,
  displayedStep: number,
  furthestStep: number,
): boolean {
  return index <= furthestStep && index !== displayedStep
}

export function isStepNavigable(
  index: number,
  displayedStep: number,
  furthestStep: number,
  navigationLocked: boolean,
): boolean {
  return !navigationLocked && isWorkflowStepIndex(index) && index <= furthestStep && index !== displayedStep
}

export function stepButtonName(index: number, displayedStep: number, label: string): string {
  if (index < displayedStep) {
    return `Go back to ${label}`
  }
  return `Return to ${label}`
}

export interface StepVisitCopy {
  readonly title: string
  readonly body: string
  readonly returnLabel: string
}

export function stepVisitCopy(
  displayedStep: WorkflowStepIndexValue,
  liveStepIndex: WorkflowStepIndexValue,
): StepVisitCopy | null {
  if (displayedStep === liveStepIndex) {
    return null
  }

  if (
    displayedStep === WorkflowStepIndex.Input &&
    liveStepIndex === WorkflowStepIndex.Review
  ) {
    return {
      title: 'Transcript saved with your review',
      body: 'You can edit this transcript and parse it again. That replaces the tickets in review. Nothing is sent to Jira until you approve them.',
      returnLabel: 'Return to ticket review',
    }
  }

  if (
    displayedStep === WorkflowStepIndex.Input &&
    liveStepIndex === WorkflowStepIndex.Created
  ) {
    return {
      title: 'These tickets are already in Jira',
      body: 'You can read or edit the transcript here. Parsing again starts a new review and does not change the Jira issues already created.',
      returnLabel: 'Return to Jira results',
    }
  }

  if (
    displayedStep === WorkflowStepIndex.Review &&
    liveStepIndex === WorkflowStepIndex.Input
  ) {
    return {
      title: 'Saved ticket review',
      body: 'These tickets are from your last parse. Approve them to create Jira issues, or return to the transcript to change it.',
      returnLabel: 'Return to transcript',
    }
  }

  if (
    displayedStep === WorkflowStepIndex.Review &&
    liveStepIndex === WorkflowStepIndex.Created
  ) {
    return {
      title: 'Rejected tickets are still here',
      body: 'Tickets already in Jira stay there and are not created again. Restore a rejected ticket when you want to create it.',
      returnLabel: 'Return to Jira results',
    }
  }

  const liveLabel = WORKFLOW_STEPS[liveStepIndex]
  return {
    title: 'Viewing an earlier step',
    body: 'Your later progress is still saved.',
    returnLabel: `Return to ${liveLabel}`,
  }
}
