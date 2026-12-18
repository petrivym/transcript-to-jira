import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Heading,
  Typography,
} from '@eleks-ui/components';
import { createEmptyTranscript } from '../../helpers/createEmptyTranscript';
import type { TranscriptData } from '../../types/transcript';
import { TranscriptFileUpload } from '../TranscriptFileUpload/TranscriptFileUpload';
import { TranscriptInput } from '../TranscriptInput/TranscriptInput';

interface TranscriptStepProps {
  transcript: TranscriptData;
  onChange: (transcript: TranscriptData) => void;
}

interface PendingFile {
  file: File;
  fileName: string;
  fileSizeLabel: string;
}

export const TranscriptStep = ({
  transcript,
  onChange,
}: TranscriptStepProps) => {
  const [pendingFile, setPendingFile] = useState<PendingFile | null>(null);
  const isFileMode =
    transcript.mode === 'file-reading' || transcript.mode === 'file-loaded';
  const textareaDisabled = isFileMode;

  const handleManualChange = (manualText: string) => {
    onChange({
      ...transcript,
      manualText,
      content: manualText,
      source: manualText.trim().length > 0 ? 'manual' : null,
      mode: manualText.trim().length > 0 ? 'manual-input' : 'empty',
      fileName: null,
      fileSizeLabel: null,
      file: null,
    });
  };

  const applyFile = (selection: PendingFile, discardText: boolean) => {
    onChange({
      ...transcript,
      ...(discardText ? { manualText: '' } : {}),
      mode: 'file-loaded',
      fileName: selection.fileName,
      fileSizeLabel: selection.fileSizeLabel,
      file: selection.file,
      source: 'file',
      content: '',
    });
  };

  const handleFileSelected = (
    file: File,
    fileName: string,
    fileSizeLabel: string,
  ) => {
    const selection = { file, fileName, fileSizeLabel };
    // Text and file cannot be combined: ask before the typed text is replaced.
    if (transcript.manualText.trim().length > 0) {
      setPendingFile(selection);
      return;
    }
    applyFile(selection, false);
  };

  const confirmReplaceText = () => {
    if (pendingFile) {
      applyFile(pendingFile, true);
    }
    setPendingFile(null);
  };

  const handleClearFile = () => {
    const hasManualText = transcript.manualText.trim().length > 0;
    onChange({
      ...createEmptyTranscript(),
      manualText: transcript.manualText,
      content: transcript.manualText,
      source: hasManualText ? 'manual' : null,
      mode: hasManualText ? 'manual-input' : 'empty',
    });
  };

  const handleFileError = () => {
    onChange({
      ...transcript,
      mode: 'error',
      fileName: null,
      fileSizeLabel: null,
      file: null,
      source: transcript.manualText.trim().length > 0 ? 'manual' : null,
      content: transcript.manualText,
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Heading
        variant="section"
        title="Enter meeting transcript"
        subtitle="Paste your meeting transcript or upload a text file."
      />

      <TranscriptInput
        value={transcript.manualText}
        disabled={textareaDisabled}
        onChange={handleManualChange}
      />

      <Box>
        <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
          Or upload a text file
        </Typography>
        <TranscriptFileUpload
          transcript={transcript}
          onSelected={handleFileSelected}
          onClear={handleClearFile}
          onError={handleFileError}
        />
      </Box>

      <Dialog
        open={pendingFile !== null}
        onClose={() => setPendingFile(null)}
        transitionDuration={0}
        aria-labelledby="confirm-replace-text-title"
        aria-describedby="confirm-replace-text-description"
      >
        <DialogTitle id="confirm-replace-text-title">
          Replace the text with a file?
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="confirm-replace-text-description">
            You already entered a transcript in the text area. Text and a file
            cannot be used together. Delete the text and upload{' '}
            {pendingFile?.fileName ?? 'the file'} instead?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={() => setPendingFile(null)}>
            No
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={confirmReplaceText}
          >
            Yes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
