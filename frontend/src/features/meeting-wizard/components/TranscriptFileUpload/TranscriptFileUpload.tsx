import { FileUpload } from '@eleks-ui/components';
import { useTranscriptFile } from '../../hooks/useTranscriptFile';
import type { TranscriptData } from '../../types/transcript';

interface TranscriptFileUploadProps {
  transcript: TranscriptData;
  onSelected: (file: File, fileName: string, fileSizeLabel: string) => void;
  onClear: () => void;
  onError: () => void;
}

export const TranscriptFileUpload = ({
  transcript,
  onSelected,
  onClear,
  onError,
}: TranscriptFileUploadProps) => {
  const {
    files,
    isReading,
    hasFile,
    handleDrop,
    handleDelete,
    handleDropRejected,
  } = useTranscriptFile({
    transcript,
    onSelected,
    onClear,
    onError,
  });

  return (
    <FileUpload
      files={files}
      onDrop={handleDrop}
      onDeleteFile={handleDelete}
      loadingType="linear"
      dropzoneTitle="or drag and drop a transcript"
      dropzoneSubtitle=".txt files only"
      dropzoneOptions={{
        accept: { 'text/plain': ['.txt'] },
        maxFiles: 1,
        multiple: false,
        disabled: isReading || hasFile,
        onDropRejected: handleDropRejected,
      }}
      sx={{ width: '100%', maxWidth: '100%' }}
    />
  );
};
