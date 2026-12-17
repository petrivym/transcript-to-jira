import { Container, Stack } from '@eleks-ui/components'
import { AppHeader } from './components/AppHeader'
import {
  CreatedTicketsSummary,
  ParserCostPanel,
  TicketReviewList,
  TicketReviewSkeleton,
  TranscriptInputPanel,
  useTranscriptWorkflow,
  WorkflowStepper,
} from './features/transcript-to-jira'
import { assertNever } from './features/transcript-to-jira/types/workflow.types'

function App() {
  const {
    transcriptText,
    attachedFile,
    fileError,
    phase,
    parseCosts,
    pricingEnabled,
    activeStepIndex,
    canParse,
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
  } = useTranscriptWorkflow()

  const renderPhaseContent = () => {
    switch (phase.status) {
      case 'idle':
        return (
          <TranscriptInputPanel
            transcriptText={transcriptText}
            attachedFile={attachedFile}
            fileError={fileError}
            canParse={canParse}
            isParsing={false}
            onTranscriptChange={handleTranscriptChange}
            onFileDrop={handleFileDrop}
            onRejectFile={handleRejectFile}
            onRemoveFile={handleRemoveFile}
            onParse={parseTranscript}
            onClearAll={discardAndReset}
          />
        )

      case 'parsing':
        return (
          <TranscriptInputPanel
            transcriptText={transcriptText}
            attachedFile={attachedFile}
            fileError={fileError}
            canParse={false}
            isParsing
            onTranscriptChange={handleTranscriptChange}
            onFileDrop={handleFileDrop}
            onRejectFile={handleRejectFile}
            onRemoveFile={handleRemoveFile}
            onParse={parseTranscript}
            onClearAll={discardAndReset}
          />
        )

      case 'review':
        return (
          <TicketReviewList
            tickets={phase.tickets}
            sourceFileName={phase.sourceFileName}
            extractedCharacters={phase.extractedCharacters}
            isCreating={false}
            onApproveAll={approveAndCreateTickets}
            onRejectAndEdit={rejectAndEditTranscript}
            onDiscardAll={discardAndReset}
            onUpdateTicket={updateReviewedTicket}
          />
        )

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
        if (phase.stage === 'create' && phase.previousTickets) {
          return (
            <TicketReviewList
              tickets={phase.previousTickets}
              isCreating={false}
              errorMessage={phase.message}
              onApproveAll={approveAndCreateTickets}
              onRejectAndEdit={rejectAndEditTranscript}
              onDiscardAll={discardAndReset}
              onUpdateTicket={updateReviewedTicket}
            />
          )
        }

        return (
          <TranscriptInputPanel
            transcriptText={transcriptText}
            attachedFile={attachedFile}
            fileError={fileError}
            canParse={canParse}
            isParsing={false}
            errorMessage={phase.message}
            onTranscriptChange={handleTranscriptChange}
            onFileDrop={handleFileDrop}
            onRejectFile={handleRejectFile}
            onRemoveFile={handleRemoveFile}
            onParse={parseTranscript}
            onClearAll={discardAndReset}
          />
        )

      default:
        return assertNever(phase)
    }
  }

  return (
    <Stack sx={{ minHeight: '100dvh', bgcolor: 'background.default', color: 'text.primary' }}>
      <AppHeader />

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
          <WorkflowStepper activeStep={activeStepIndex} />
          {pricingEnabled === true && (
            <ParserCostPanel records={parseCosts} onClear={clearParseCosts} />
          )}
          {renderPhaseContent()}
        </Stack>
      </Container>
    </Stack>
  )
}

export default App
