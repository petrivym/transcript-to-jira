import { useEffect, useRef, useState } from 'react'
import { Box, Container, Stack } from '@eleks-ui/components'
import { AppHeader } from './components/AppHeader'
import type { DraftTicket } from './shared/ticket.types'
import {
  CreatedTicketsSummary,
  DiscardRunDialog,
  ParserCostPanel,
  ReparseConfirmDialog,
  TicketReviewList,
  TicketReviewSkeleton,
  TranscriptInputPanel,
  useTranscriptWorkflow,
  WorkflowActionsProvider,
  WorkflowStepNotice,
  WorkflowStepper,
} from './features/transcript-to-jira'
import {
  WorkflowStepIndex,
  assertNever,
} from './features/transcript-to-jira/types/workflow.types'

function App() {
  const {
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
  } = useTranscriptWorkflow()

  const [reparseConfirmOpen, setReparseConfirmOpen] = useState(false)
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const stepContentRef = useRef<HTMLDivElement>(null)
  const shouldFocusStep = useRef(false)

  useEffect(() => {
    if (!shouldFocusStep.current) {
      return
    }
    shouldFocusStep.current = false
    stepContentRef.current?.focus({ preventScroll: true })
  }, [displayedStep])

  const handleSelectStep = (stepIndex: number) => {
    const moved = selectStep(stepIndex)
    if (moved) {
      shouldFocusStep.current = true
    }
  }

  const requestParse = () => {
    if (phase.status === 'completed') {
      setReparseConfirmOpen(true)
      return
    }
    void parseTranscript()
  }

  const confirmReparse = () => {
    setReparseConfirmOpen(false)
    void parseTranscript()
  }

  const requestDiscard = () => {
    if (furthestStep > WorkflowStepIndex.Input) {
      setDiscardConfirmOpen(true)
      return
    }
    discardAndReset()
  }

  const confirmDiscard = () => {
    setDiscardConfirmOpen(false)
    discardAndReset()
  }

  const transcriptPanel = (options: { readonly isParsing: boolean; readonly errorMessage?: string }) => (
    <TranscriptInputPanel
      transcriptText={transcriptText}
      attachedFile={attachedFile}
      fileError={fileError}
      canParse={options.isParsing ? false : canParse}
      isParsing={options.isParsing}
      errorMessage={options.errorMessage}
      onTranscriptChange={handleTranscriptChange}
      onFileDrop={handleFileDrop}
      onRejectFile={handleRejectFile}
      onRemoveFile={handleRemoveFile}
      onParse={requestParse}
      onClearAll={requestDiscard}
    />
  )

  const reviewList = (
    tickets: readonly DraftTicket[],
    options: {
      readonly readOnly: boolean
      readonly sourceFileName?: string
      readonly extractedCharacters?: number
      readonly errorMessage?: string
    },
  ) => (
    <TicketReviewList
      tickets={tickets}
      sourceFileName={options.sourceFileName}
      extractedCharacters={options.extractedCharacters}
      isCreating={false}
      readOnly={options.readOnly}
      errorMessage={options.errorMessage}
      rejectedTicketIds={rejectedTicketIds}
      createdDraftIds={createdDraftIds}
      createdTicketKeys={new Map(createdInJira.map((ticket) => [ticket.draftId, ticket.jiraKey]))}
      board={phase.status === 'review' ? phase.board : (savedReview?.board ?? board)}
      onRejectTicket={rejectReviewedTicket}
      onRestoreTicket={restoreReviewedTicket}
      onApproveAll={approveAndCreateTickets}
      onRejectAndEdit={rejectAndEditTranscript}
      onDiscardAll={discardAndReset}
      onUpdateTicket={updateReviewedTicket}
    />
  )

  const renderPhaseContent = () => {
    switch (phase.status) {
      case 'idle':
        return transcriptPanel({ isParsing: false })

      case 'parsing':
        return transcriptPanel({ isParsing: true })

      case 'review':
        return reviewList(phase.tickets, {
          readOnly: false,
          sourceFileName: phase.sourceFileName,
          extractedCharacters: phase.extractedCharacters,
        })

      case 'creating':
        return (
          <Stack spacing={3}>
            <TicketReviewSkeleton label="Creating approved tickets on your Jira board..." />
          </Stack>
        )

      case 'completed':
        return (
          <CreatedTicketsSummary
            created={phase.created}
            failed={phase.failed}
            onReset={discardAndReset}
          />
        )

      case 'error':
        if (phase.stage === 'create' && (savedReview || phase.previousTickets)) {
          return reviewList(savedReview?.tickets ?? phase.previousTickets ?? [], {
            readOnly: false,
            sourceFileName: savedReview?.sourceFileName,
            extractedCharacters: savedReview?.extractedCharacters,
            errorMessage: phase.message,
          })
        }

        return transcriptPanel({ isParsing: false, errorMessage: phase.message })

      default:
        return assertNever(phase)
    }
  }

  const renderVisitedStep = () => {
    if (displayedStep === WorkflowStepIndex.Input) {
      return (
        <Stack spacing={3}>
          <WorkflowStepNotice
            displayedStep={displayedStep}
            liveStepIndex={liveStepIndex}
            onReturn={() => handleSelectStep(liveStepIndex)}
          />
          {transcriptPanel({ isParsing: false })}
        </Stack>
      )
    }

    if (displayedStep === WorkflowStepIndex.Review && savedReview) {
      return (
        <Stack spacing={3}>
          <WorkflowStepNotice
            displayedStep={displayedStep}
            liveStepIndex={liveStepIndex}
            onReturn={() => handleSelectStep(liveStepIndex)}
          />
          {reviewList(savedReview.tickets, {
            readOnly: false,
            sourceFileName: savedReview.sourceFileName,
            extractedCharacters: savedReview.extractedCharacters,
          })}
        </Stack>
      )
    }

    if (
      displayedStep === WorkflowStepIndex.Created &&
      phase.status !== 'completed' &&
      createdInJira.length > 0
    ) {
      return (
        <Stack spacing={3}>
          <WorkflowStepNotice
            displayedStep={displayedStep}
            liveStepIndex={liveStepIndex}
            onReturn={() => handleSelectStep(liveStepIndex)}
          />
          <CreatedTicketsSummary created={createdInJira} failed={[]} onReset={discardAndReset} />
        </Stack>
      )
    }

    return renderPhaseContent()
  }

  const stepBody = displayedStep === liveStepIndex ? renderPhaseContent() : renderVisitedStep()

  return (
    <Stack sx={{ height: '100dvh', overflow: 'hidden', bgcolor: 'background.default', color: 'text.primary' }}>
      <AppHeader />

      <WorkflowActionsProvider>
        <Container
          component="main"
          maxWidth="md"
          sx={(theme) => ({
            flexGrow: 1,
            py: 3,
            [theme.breakpoints.up('sm')]: { py: 5 },
          })}
        >
          <Stack spacing={3}>
            <WorkflowStepper
              activeStep={displayedStep}
              furthestStep={furthestStep}
              navigationLocked={isBusy}
              onSelectStep={handleSelectStep}
            />
            {pricingEnabled === true && (
              <ParserCostPanel records={parseCosts} onClear={clearParseCosts} />
            )}
            <Box
              ref={stepContentRef}
              tabIndex={-1}
              sx={{ outline: 'none' }}
            >
              {stepBody}
            </Box>
          </Stack>
        </Container>
      </WorkflowActionsProvider>

      <ReparseConfirmDialog
        open={reparseConfirmOpen}
        onCancel={() => setReparseConfirmOpen(false)}
        onConfirm={confirmReparse}
      />
      <DiscardRunDialog
        open={discardConfirmOpen}
        onCancel={() => setDiscardConfirmOpen(false)}
        onConfirm={confirmDiscard}
      />
    </Stack>
  )
}

export default App
