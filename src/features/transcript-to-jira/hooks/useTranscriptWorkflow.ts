import { useCallback, useEffect, useState } from 'react'
import type { DraftTicket, TranscriptParserUsage } from '../../../shared/ticket.types'
import {
  TranscriptRequestError,
  createJiraTicketsRequest,
  fetchPricingEnabled,
  parseTranscriptRequest,
} from '../services/transcriptApi'
import {
  ParseCostOutcome,
  type ParseCostRecord,
  type WorkflowPhase,
} from '../types/workflow.types'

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
  const [parseCosts, setParseCosts] = useState<readonly ParseCostRecord[]>([])
  const [pricingEnabled, setPricingEnabled] = useState<boolean | null>(null)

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

  const activeStepIndex =
    phase.status === 'idle' ||
    phase.status === 'parsing' ||
    (phase.status === 'error' && phase.stage === 'parse')
      ? 0
      : phase.status === 'review' ||
          phase.status === 'creating' ||
          (phase.status === 'error' && phase.stage === 'create')
        ? 1
        : 2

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
      setPhase({
        status: 'review',
        tickets: response.tickets,
        sourceFileName: response.sourceFileName,
        extractedCharacters: response.extractedCharacters,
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

      if (!targetTickets || targetTickets.length === 0) {
        return
      }

      setPhase({
        status: 'creating',
        tickets: targetTickets,
      })

      try {
        const result = await createJiraTicketsRequest(targetTickets)
        setPhase({
          status: 'completed',
          created: result.created,
          failed: result.failed,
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
          previousTickets: targetTickets,
        })
      }
    },
    [phase],
  )

  const updateReviewedTicket = useCallback((updatedTicket: DraftTicket) => {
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

  const rejectAndEditTranscript = useCallback(() => {
    setPhase({ status: 'idle' })
  }, [])

  const discardAndReset = useCallback(() => {
    setTranscriptText('')
    setAttachedFile(null)
    setFileError(null)
    setPhase({ status: 'idle' })
  }, [])

  return {
    transcriptText,
    attachedFile,
    fileError,
    phase,
    parseCosts,
    pricingEnabled,
    activeStepIndex,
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
    discardAndReset,
    clearParseCosts,
  }
}

function replaceDraftTicket(
  tickets: readonly DraftTicket[],
  updatedTicket: DraftTicket,
): readonly DraftTicket[] {
  return tickets.map((ticket) => (ticket.id === updatedTicket.id ? updatedTicket : ticket))
}
