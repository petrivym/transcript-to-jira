import { useCallback, useMemo } from 'react';
import type { FileUploadItemData } from '@eleks-ui/components';
import { useAppToast } from '../../../shared/hooks/useAppToast';
import { formatFileSize } from '../helpers/formatFileSize';
import { isTxtFile } from '../helpers/isTxtFile';
import type { TranscriptData } from '../types/transcript';

interface UseTranscriptFileParams {
  transcript: TranscriptData;
  onReading: (fileName: string, fileSizeLabel: string) => void;
  onLoaded: (fileName: string, fileSizeLabel: string, content: string) => void;
  onClear: () => void;
  onError: () => void;
}

export const useTranscriptFile = ({
  transcript,
  onReading,
  onLoaded,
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

  const readFile = useCallback(
    (file: File) => {
      if (isReading) {
        return;
      }

      if (!isTxtFile(file)) {
        showError('Unsupported file format. Please upload a .txt file.');
        onError();
        return;
      }

      const fileSizeLabel = formatFileSize(file.size);
      onReading(file.name, fileSizeLabel);

      const reader = new FileReader();

      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result.trim()) {
          showError('The selected file is empty. Please choose another file.');
          onClear();
          return;
        }
        onLoaded(file.name, fileSizeLabel, result);
      };

      reader.onerror = () => {
        showError('Failed to read the file. Please try again.');
        onClear();
      };

      try {
        reader.readAsText(file);
      } catch {
        showError('Unexpected error while processing the file.');
        onClear();
      }
    },
    [isReading, onClear, onError, onLoaded, onReading, showError],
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

      readFile(file);
    },
    [isReading, onError, readFile, showError],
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
