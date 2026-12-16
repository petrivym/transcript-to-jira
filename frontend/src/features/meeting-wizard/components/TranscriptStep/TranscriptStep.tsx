import { Box, Heading, Typography } from '@eleks-ui/components';
import { createEmptyTranscript } from '../../helpers/createEmptyTranscript';
import type { TranscriptData } from '../../types/transcript';
import { TranscriptFileUpload } from '../TranscriptFileUpload/TranscriptFileUpload';
import { TranscriptInput } from '../TranscriptInput/TranscriptInput';

interface TranscriptStepProps {
  transcript: TranscriptData;
  onChange: (transcript: TranscriptData) => void;
}

export const TranscriptStep = ({
  transcript,
  onChange,
}: TranscriptStepProps) => {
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

  const handleFileSelected = (
    file: File,
    fileName: string,
    fileSizeLabel: string,
  ) => {
    onChange({
      ...transcript,
      mode: 'file-loaded',
      fileName,
      fileSizeLabel,
      file,
      source: 'file',
      content: '',
    });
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
    </Box>
  );
};
