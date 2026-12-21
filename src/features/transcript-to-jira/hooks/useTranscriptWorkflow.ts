import { useCallback, useEffect, useState } from 'react'
import type {
  CreatedJiraTicket,
  DraftTicket,
  JiraBoardMetadata,
  TicketCreationFailure,
  TranscriptParserUsage,
} from '../../../shared/ticket.types'
import { FALLBACK_BOARD_METADATA } from '../../../shared/ticket.types'
import {
  TranscriptRequestError,
  createJiraTicketsRequest,
  fetchPricingEnabled,
  parseTranscriptRequest,
} from '../services/transcriptApi'
import {
  ParseCostOutcome,
  type ParseCostRecord,
  type SavedTicketReview,
  type WorkflowPhase,
  type WorkflowStepIndex,
  isWorkflowStepIndex,
} from '../types/workflow.types'
import {
  furthestReachableStep,
  liveStepIndexForPhase,
  resolveDisplayedStep,
} from '../utils/workflowNavigation'

const MAX_CLIENT_FILE_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_EXTENSIONS = ['.txt'] as const

/** MIME map passed to the file picker so only plain-text transcripts can be chosen. */
export const transcriptFileAccept = {
  'text/plain': [...ALLOWED_EXTENSIONS],
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function validateSelectedFile(file: File): string | null {
  const lowerName = file.name.toLowerCase()
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasValidExt) {
    return `Unsupported file "${file.name}". Please attach a .txt file.`
  }
  if (file.size === 0) {
    return `The selected file "${file.name}" is empty.`
  }
  if (file.size > MAX_CLIENT_FILE_BYTES) {
    return `The selected file "${file.name}" exceeds the 10 MB limit.`
  }
  return null
}

export function useTranscriptWorkflow() {
  const [transcriptText, setTranscriptText] = useState('')
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [phase, setPhase] = useState<WorkflowPhase>({ status: 'idle' })
  const [savedReview, setSavedReview] = useState<SavedTicketReview | null>(null)
  const [rejectedTicketIds, setRejectedTicketIds] = useState<ReadonlySet<string>>(() => new Set())
  const [createdInJira, setCreatedInJira] = useState<readonly CreatedJiraTicket[]>([])
  const [viewedStep, setViewedStep] = useState<WorkflowStepIndex | null>(null)
  const [parseCosts, setParseCosts] = useState<readonly ParseCostRecord[]>([])
  const [pricingEnabled, setPricingEnabled] = useState<boolean | null>(null)
  const [board, setBoard] = useState<JiraBoardMetadata>(FALLBACK_BOARD_METADATA)

  useEffect(() => {
    const controller = new AbortController()
    void fetchPricingEnabled(controller.signal).then((enabled) => {
      if (enabled === null || controller.signal.aborted) {
        return
      }
      setPricingEnabled(enabled)
      if (!enabled) {
        setParseCosts([])
      }
    })
    return () => controller.abort()
  }, [])

  const isBusy = phase.status === 'parsing' || phase.status === 'creating'
  const hasInput =
    transcriptText.trim().length > 0 || (attachedFile !== null && !fileError)
  const canParse = hasInput && !isBusy

  const liveStepIndex = liveStepIndexForPhase(phase)
  const createdDraftIds = new Set(createdInJira.map((ticket) => ticket.draftId))
  const furthestStep = furthestReachableStep(
    phase,
    savedReview !== null,
    createdInJira.length > 0,
  )
  const displayedStep = resolveDisplayedStep(viewedStep, liveStepIndex, furthestStep)

  const handleTranscriptChange = useCallback((nextText: string) => {
    setTranscriptText(nextText)
  }, [])

  const handleFileDrop = useCallback((files: File[]) => {
    const firstFile = files[0]
    if (!firstFile) {
      return
    }
    const validationMessage = validateSelectedFile(firstFile)
    if (validationMessage) {
      setAttachedFile(null)
      setFileError(validationMessage)
      return
    }
    setFileError(null)
    setAttachedFile(firstFile)
  }, [])

  const handleRejectFile = useCallback((file: File) => {
    setAttachedFile(null)
    setFileError(
      validateSelectedFile(file) ??
        `Unsupported file "${file.name}". Please attach a .txt file.`,
    )
  }, [])

  const handleRemoveFile = useCallback(() => {
    setAttachedFile(null)
    setFileError(null)
  }, [])

  const rememberParseCost = useCallback(
    (
      usage: TranscriptParserUsage,
      outcome: ParseCostRecord['outcome'],
      ticketCount: number | null,
    ) => {
      setParseCosts((current) => [
        {
          id: crypto.randomUUID(),
          recordedAt: new Date().toISOString(),
          outcome,
          ticketCount,
          usage,
        },
        ...current,
      ])
    },
    [],
  )

  const clearParseCosts = useCallback(() => {
    setParseCosts([])
  }, [])

  const parseTranscript = useCallback(async () => {
    if (!hasInput) {
      return
    }

    setViewedStep(null)
    setPhase({ status: 'parsing' })
    try {
      const response = await parseTranscriptRequest({
        transcriptText,
        file: attachedFile,
      })

      if (!transcriptText.trim() && response.extractedText) {
        setTranscriptText(response.extractedText)
      }

      setPricingEnabled(response.pricingEnabled)
      if (response.pricingEnabled) {
        rememberParseCost(response.usage, ParseCostOutcome.Success, response.tickets.length)
      } else {
        setParseCosts([])
      }
      setRejectedTicketIds(new Set())
      setCreatedInJira([])
      setBoard(response.board)
      setSavedReview({
        tickets: response.tickets,
        sourceFileName: response.sourceFileName,
        extractedCharacters: response.extractedCharacters,
        board: response.board,
      })
      setViewedStep(null)
      setPhase({
        status: 'review',
        tickets: response.tickets,
        sourceFileName: response.sourceFileName,
        extractedCharacters: response.extractedCharacters,
        board: response.board,
      })
    } catch (error: unknown) {
      if (error instanceof TranscriptRequestError) {
        setPricingEnabled(error.pricingEnabled)
        if (error.usage && error.pricingEnabled) {
          rememberParseCost(error.usage, ParseCostOutcome.Error, null)
        } else if (!error.pricingEnabled) {
          setParseCosts([])
        }
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to analyze transcript with Claude.'
      setPhase({
        status: 'error',
        stage: 'parse',
        message,
      })
    }
  }, [attachedFile, hasInput, rememberParseCost, transcriptText])

  const approveAndCreateTickets = useCallback(
    async (ticketsToCreate?: readonly DraftTicket[]) => {
      const targetTickets =
        ticketsToCreate ??
        (phase.status === 'review'
          ? phase.tickets
          : phase.status === 'error'
            ? phase.previousTickets
            : undefined)

      const pendingTickets = targetTickets?.filter(
        (ticket) => !createdInJira.some((created) => created.draftId === ticket.id),
      )

      if (!pendingTickets || pendingTickets.length === 0) {
        return
      }

      const priorCreated = createdInJira
      const priorFailed = phase.status === 'completed' ? phase.failed : []
      setViewedStep(null)
      setPhase({
        status: 'creating',
        tickets: pendingTickets,
      })

      try {
        const result = await createJiraTicketsRequest(pendingTickets)
        const mergedCreated = mergeCreatedTickets(priorCreated, result.created)
        const mergedIds = new Set(mergedCreated.map((ticket) => ticket.draftId))
        setCreatedInJira(mergedCreated)
        setPhase({
          status: 'completed',
          created: mergedCreated,
          failed: mergeCreationFailures(priorFailed, result.failed, mergedIds),
        })
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create approved tickets on Jira.'
        setPhase({
          status: 'error',
          stage: 'create',
          message,
          previousTickets: pendingTickets,
        })
      }
    },
    [createdInJira, phase],
  )

  const updateReviewedTicket = useCallback((updatedTicket: DraftTicket) => {
    setSavedReview((current) =>
      current
        ? { ...current, tickets: replaceDraftTicket(current.tickets, updatedTicket) }
        : current,
    )
    setPhase((current) => {
      if (current.status === 'review') {
        return {
          ...current,
          tickets: replaceDraftTicket(current.tickets, updatedTicket),
        }
      }

      if (current.status === 'error' && current.stage === 'create' && current.previousTickets) {
        return {
          ...current,
          previousTickets: replaceDraftTicket(current.previousTickets, updatedTicket),
        }
      }

      return current
    })
  }, [])

  const rejectReviewedTicket = useCallback((ticketId: string) => {
    setRejectedTicketIds((current) => {
      if (current.has(ticketId)) {
        return current
      }
      const next = new Set(current)
      next.add(ticketId)
      return next
    })
  }, [])

  const restoreReviewedTicket = useCallback((ticketId: string) => {
    setRejectedTicketIds((current) => {
      if (!current.has(ticketId)) {
        return current
      }
      const next = new Set(current)
      next.delete(ticketId)
      return next
    })
  }, [])

  const selectStep = useCallback(
    (stepIndex: number): boolean => {
      if (isBusy || !isWorkflowStepIndex(stepIndex) || stepIndex > furthestStep) {
        return false
      }

      const nextViewed = stepIndex === liveStepIndex ? null : stepIndex
      const nextDisplayed = resolveDisplayedStep(nextViewed, liveStepIndex, furthestStep)
      if (nextDisplayed === displayedStep) {
        return false
      }

      setViewedStep(nextViewed)
      return true
    },
    [displayedStep, furthestStep, isBusy, liveStepIndex],
  )

  const rejectAndEditTranscript = useCallback(() => {
    setViewedStep(null)
    setPhase({ status: 'idle' })
  }, [])

  const discardAndReset = useCallback(() => {
    setTranscriptText('')
    setAttachedFile(null)
    setFileError(null)
    setSavedReview(null)
    setRejectedTicketIds(new Set())
    setCreatedInJira([])
    setBoard(FALLBACK_BOARD_METADATA)
    setViewedStep(null)
    setPhase({ status: 'idle' })
  }, [])

  return {
    transcriptText,
    attachedFile,
    fileError,
    phase,
    parseCosts,
    pricingEnabled,
    board,
    savedReview,
    rejectedTicketIds,
    createdInJira,
    createdDraftIds,
    liveStepIndex,
    furthestStep,
    displayedStep,
    canParse,
    isBusy,
    handleTranscriptChange,
    handleFileDrop,
    handleRejectFile,
    handleRemoveFile,
    parseTranscript,
    approveAndCreateTickets,
    updateReviewedTicket,
    rejectAndEditTranscript,
    rejectReviewedTicket,
    restoreReviewedTicket,
    selectStep,
    discardAndReset,
    clearParseCosts,
  }
}

function mergeCreatedTickets(
  current: readonly CreatedJiraTicket[],
  next: readonly CreatedJiraTicket[],
): readonly CreatedJiraTicket[] {
  const byDraftId = new Map(current.map((ticket) => [ticket.draftId, ticket]))
  for (const ticket of next) {
    byDraftId.set(ticket.draftId, ticket)
  }
  return [...byDraftId.values()]
}

function mergeCreationFailures(
  current: readonly TicketCreationFailure[],
  next: readonly TicketCreationFailure[],
  createdIds: ReadonlySet<string>,
): readonly TicketCreationFailure[] {
  const byDraftId = new Map<string, TicketCreationFailure>()
  for (const failure of [...current, ...next]) {
    if (!createdIds.has(failure.draftId)) {
      byDraftId.set(failure.draftId, failure)
    }
  }
  return [...byDraftId.values()]
}

function replaceDraftTicket(
  tickets: readonly DraftTicket[],
  updatedTicket: DraftTicket,
): readonly DraftTicket[] {
  return tickets.map((ticket) => (ticket.id === updatedTicket.id ? updatedTicket : ticket))
}
