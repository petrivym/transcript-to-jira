import { TextField } from '@eleks-ui/components';
import { TRANSCRIPT_WORD_LIMIT } from '../../constants/transcript';
import { countWords } from '../../helpers/countWords';

interface TranscriptInputProps {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

export const TranscriptInput = ({
  value,
  disabled,
  onChange,
}: TranscriptInputProps) => {
  const wordCount = countWords(value);
  const exceedsLimit = wordCount > TRANSCRIPT_WORD_LIMIT;
  const showError = !disabled && exceedsLimit;

  const helperText = disabled
    ? 'Manual input is disabled while a file is loaded. Remove the file to edit text.'
    : showError
      ? `Maximum ${TRANSCRIPT_WORD_LIMIT} words allowed (${wordCount} words entered).`
      : `${wordCount} / ${TRANSCRIPT_WORD_LIMIT} words`;

  return (
    <TextField
      label="Meeting transcript"
      placeholder="Paste your meeting transcript here..."
      multiline
      minRows={10}
      fullWidth
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      error={showError}
      helperText={helperText}
    />
  );
};
