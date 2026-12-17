import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import {
  Alert,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FileUpload,
  Heading,
  Stack,
  TextField,
  Typography,
} from '@eleks-ui/components'
import type { FileUploadItemData } from '@eleks-ui/components'
import { formatFileSize, transcriptFileAccept } from '../hooks/useTranscriptWorkflow'
import { StickyActionBar } from './StickyActionBar'

export interface TranscriptInputPanelProps {
  readonly transcriptText: string
  readonly attachedFile: File | null
  readonly fileError: string | null
  readonly canParse: boolean
  readonly isParsing: boolean
  readonly errorMessage?: string
  readonly onTranscriptChange: (value: string) => void
  readonly onFileDrop: (files: File[]) => void
  readonly onRejectFile: (file: File) => void
  readonly onRemoveFile: () => void
  readonly onParse: () => void
  readonly onClearAll: () => void
}

export function TranscriptInputPanel({
  transcriptText,
  attachedFile,
  fileError,
  canParse,
  isParsing,
  errorMessage,
  onTranscriptChange,
  onFileDrop,
  onRejectFile,
  onRemoveFile,
  onParse,
  onClearAll,
}: TranscriptInputPanelProps) {
  const uploadedFiles: FileUploadItemData[] = attachedFile
    ? [
        {
          name: attachedFile.name,
          size: formatFileSize(attachedFile.size),
          isLoading: isParsing,
          progress: 100,
        },
      ]
    : []

  const hasContentToClear =
    transcriptText.trim().length > 0 || attachedFile !== null || Boolean(fileError)

  return (
    <Card variant="outlined" aria-busy={isParsing}>
      <CardContent>
        <Stack spacing={3}>
          <Heading
            variant="section"
            title="1. Meeting Transcript Input"
            subtitle="Paste your meeting transcript below or attach a .txt file for the Transcript Parser Claude Agent to analyze."
            divider
          />

          {errorMessage && (
            <Alert severity="error" title="Transcript analysis failed">
              {errorMessage}
            </Alert>
          )}

          <TextField
            label="Transcript"
            placeholder="Paste the meeting transcript here..."
            multiline
            minRows={10}
            maxRows={22}
            fullWidth
            disabled={isParsing}
            value={transcriptText}
            onChange={(event) => onTranscriptChange(event.target.value)}
            helperText={
              transcriptText.trim().length > 0
                ? `${transcriptText.trim().length} characters ready for analysis`
                : 'You can paste plain text, speaker notes, or combine text with an attached document.'
            }
          />

          <Divider />

          <Stack spacing={1.5}>
            <Typography variant="subtitle2" component="h3">
              Attach Transcript Document (Optional)
            </Typography>
            <FileUpload
              files={uploadedFiles}
              onDrop={onFileDrop}
              onDeleteFile={onRemoveFile}
              dropzoneTitle="or drag and drop a transcript file"
              dropzoneSubtitle="Supported format: .TXT (max. 10MB)"
              dropzoneState={fileError ? 'error' : 'default'}
              dropzoneErrorMessage={fileError ?? undefined}
              dropzoneOptions={{
                multiple: false,
                disabled: isParsing,
                accept: transcriptFileAccept,
                onDropRejected: (rejections) => {
                  const rejectedFile = rejections[0]?.file
                  if (rejectedFile) {
                    onRejectFile(rejectedFile)
                  }
                },
              }}
              sx={{ width: '100%' }}
            />
          </Stack>

          {isParsing && (
            <>
              <Divider />
              <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
                role="status"
                aria-live="polite"
              >
                <CircularProgress size={22} aria-label="Analyzing transcript" />
                <Typography variant="body2" color="text.secondary">
                  Analyzing your transcript and drafting Jira tickets.
                </Typography>
              </Stack>
            </>
          )}

          <StickyActionBar>
            <Stack
              spacing={2}
              useFlexGap
              sx={(theme) => ({
                flexDirection: 'column-reverse',
                [theme.breakpoints.up('sm')]: {
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                },
              })}
            >
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<DeleteOutlineIcon />}
                disabled={!hasContentToClear || isParsing}
                onClick={onClearAll}
              >
                Clear input
              </Button>
              <Button
                variant="contained"
                startIcon={
                  isParsing ? (
                    <CircularProgress size={18} color="inherit" aria-hidden />
                  ) : (
                    <AutoAwesomeOutlinedIcon />
                  )
                }
                disabled={!canParse}
                onClick={onParse}
              >
                {isParsing ? 'Analyzing transcript...' : 'Parse transcript to tickets'}
              </Button>
            </Stack>
          </StickyActionBar>
        </Stack>
      </CardContent>
    </Card>
  )
}
