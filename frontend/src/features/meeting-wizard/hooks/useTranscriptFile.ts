import { useCallback, useMemo } from 'react';
import type { FileUploadItemData } from '@eleks-ui/components';
import { TRANSCRIPT_MAX_FILE_SIZE_BYTES } from '../../../shared/constants/transcript';
import { useAppToast } from '../../../shared/hooks/useAppToast';
import { formatFileSize } from '../helpers/formatFileSize';
import { isTxtFile } from '../helpers/isTxtFile';
import type { TranscriptData } from '../types/transcript';

interface UseTranscriptFileParams {
  transcript: TranscriptData;
  onSelected: (file: File, fileName: string, fileSizeLabel: string) => void;
  onClear: () => void;
  onError: () => void;
}

export const useTranscriptFile = ({
  transcript,
  onSelected,
  onClear,
  onError,
}: UseTranscriptFileParams) => {
  const { showError } = useAppToast();
  const isReading = transcript.mode === 'file-reading';
  const hasFile =
    transcript.mode === 'file-loaded' ||
    transcript.mode === 'file-reading' ||
    (transcript.fileName != null && transcript.source === 'file');

  const files: FileUploadItemData[] = useMemo(
    () =>
      transcript.fileName != null
        ? [
            {
              name: transcript.fileName,
              size: transcript.fileSizeLabel ?? '',
              isLoading: isReading,
              progress: isReading ? undefined : 100,
            },
          ]
        : [],
    [isReading, transcript.fileName, transcript.fileSizeLabel],
  );

  const selectFile = useCallback(
    (file: File) => {
      if (isReading) {
        return;
      }

      if (!isTxtFile(file)) {
        showError('Unsupported file format. Please upload a .txt file.');
        onError();
        return;
      }

      if (file.size > TRANSCRIPT_MAX_FILE_SIZE_BYTES) {
        showError(
          `File exceeds the maximum size of ${formatFileSize(TRANSCRIPT_MAX_FILE_SIZE_BYTES)}.`,
        );
        onError();
        return;
      }

      const fileSizeLabel = formatFileSize(file.size);
      onSelected(file, file.name, fileSizeLabel);
    },
    [isReading, onError, onSelected, showError],
  );

  const handleDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (isReading) {
        return;
      }

      const file = acceptedFiles[0];
      if (!file) {
        showError('Unsupported file format. Please upload a .txt file.');
        onError();
        return;
      }

      selectFile(file);
    },
    [isReading, onError, selectFile, showError],
  );

  const handleDelete = useCallback(() => {
    onClear();
  }, [onClear]);

  const handleDropRejected = useCallback(() => {
    showError('Unsupported file format. Please upload a .txt file.');
    onError();
  }, [onError, showError]);

  return {
    files,
    isReading,
    hasFile,
    handleDrop,
    handleDelete,
    handleDropRejected,
  };
};
