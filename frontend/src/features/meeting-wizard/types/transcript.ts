export type TranscriptMode =
  | 'empty'
  | 'manual-input'
  | 'file-reading'
  | 'file-loaded'
  | 'error';

export type TranscriptSource = 'manual' | 'file' | null;

export interface TranscriptData {
  mode: TranscriptMode;
  manualText: string;
  fileName: string | null;
  fileSizeLabel: string | null;
  file: File | null;
  content: string;
  source: TranscriptSource;
}
