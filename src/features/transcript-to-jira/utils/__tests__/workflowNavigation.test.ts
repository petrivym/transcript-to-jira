import { describe, expect, it } from 'vitest'
import { WorkflowStepIndex, type WorkflowPhase } from '../../types/workflow.types'
import {
  furthestReachableStep,
  isStepCompleted,
  isStepNavigable,
  liveStepIndexForPhase,
  resolveDisplayedStep,
  stepButtonName,
  stepVisitCopy,
} from '../workflowNavigation'

const idle: WorkflowPhase = { status: 'idle' }
const review: WorkflowPhase = {
  status: 'review',
  tickets: [],
  extractedCharacters: 10,
  board: {
    projectKey: 'KAN',
    boardId: 1,
    issueTypes: ['Story', 'Task', 'Bug'],
    members: [],
  },
}
const completed: WorkflowPhase = { status: 'completed', created: [], failed: [] }

describe('workflow step navigation', () => {
  it('keeps future steps closed until the user reaches them', () => {
    expect(liveStepIndexForPhase(idle)).toBe(WorkflowStepIndex.Input)
    expect(furthestReachableStep(idle, false)).toBe(WorkflowStepIndex.Input)
    expect(
      isStepNavigable(WorkflowStepIndex.Review, WorkflowStepIndex.Input, WorkflowStepIndex.Input, false),
    ).toBe(false)
    expect(isStepCompleted(WorkflowStepIndex.Input, WorkflowStepIndex.Input, WorkflowStepIndex.Input)).toBe(
      false,
    )
  })

  it('lets the user reopen the transcript once tickets are in review', () => {
    const furthest = furthestReachableStep(review, true)
    expect(furthest).toBe(WorkflowStepIndex.Review)
    expect(
      isStepNavigable(WorkflowStepIndex.Input, WorkflowStepIndex.Review, furthest, false),
    ).toBe(true)
    expect(
      isStepNavigable(WorkflowStepIndex.Review, WorkflowStepIndex.Review, furthest, false),
    ).toBe(false)
    expect(
      isStepNavigable(WorkflowStepIndex.Created, WorkflowStepIndex.Review, furthest, false),
    ).toBe(false)
    expect(isStepCompleted(WorkflowStepIndex.Input, WorkflowStepIndex.Review, furthest)).toBe(true)
  })

  it('locks every step while work is in flight', () => {
    const furthest = furthestReachableStep({ status: 'creating', tickets: [] }, true)
    expect(
      isStepNavigable(WorkflowStepIndex.Input, WorkflowStepIndex.Review, furthest, true),
    ).toBe(false)
  })

  it('keeps the parsed review reachable after the user goes back to the transcript', () => {
    expect(furthestReachableStep(idle, true)).toBe(WorkflowStepIndex.Review)
    expect(resolveDisplayedStep(WorkflowStepIndex.Review, WorkflowStepIndex.Input, WorkflowStepIndex.Review)).toBe(
      WorkflowStepIndex.Review,
    )
    expect(stepVisitCopy(WorkflowStepIndex.Review, WorkflowStepIndex.Input)?.returnLabel).toBe(
      'Return to transcript',
    )
  })

  it('treats submitted tickets as read-only when the user looks back from Jira results', () => {
    const copy = stepVisitCopy(WorkflowStepIndex.Review, WorkflowStepIndex.Created)
    expect(copy?.title).toBe('Rejected tickets are still here')
    expect(stepButtonName(WorkflowStepIndex.Review, WorkflowStepIndex.Created, 'Review Parsed Tickets')).toBe(
      'Go back to Review Parsed Tickets',
    )
    expect(stepButtonName(WorkflowStepIndex.Created, WorkflowStepIndex.Input, 'Created on Jira')).toBe(
      'Return to Created on Jira',
    )
  })

  it('drops a stale visited step that is no longer reachable', () => {
    expect(
      resolveDisplayedStep(WorkflowStepIndex.Created, WorkflowStepIndex.Input, WorkflowStepIndex.Input),
    ).toBe(WorkflowStepIndex.Input)
  })

  it('keeps the Jira step reachable when tickets were already created', () => {
    const createError: WorkflowPhase = {
      status: 'error',
      stage: 'create',
      message: 'Jira is unavailable',
      previousTickets: [],
    }
    expect(furthestReachableStep(createError, true, true)).toBe(WorkflowStepIndex.Created)
    expect(liveStepIndexForPhase(createError)).toBe(WorkflowStepIndex.Review)
  })

  it('follows the live step when the user has not chosen another one', () => {
    expect(resolveDisplayedStep(null, WorkflowStepIndex.Review, WorkflowStepIndex.Review)).toBe(
      WorkflowStepIndex.Review,
    )
    expect(liveStepIndexForPhase(completed)).toBe(WorkflowStepIndex.Created)
  })
})
