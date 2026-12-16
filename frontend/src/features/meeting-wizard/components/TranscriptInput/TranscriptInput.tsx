import { TextField } from '@eleks-ui/components';
import { TRANSCRIPT_CHAR_LIMIT } from '../../constants/transcript';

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
  const characterCount = value.length;
  const helperText = disabled
    ? 'Manual input is disabled while a file is loaded. Remove the file to edit text.'
    : `${characterCount} / ${TRANSCRIPT_CHAR_LIMIT} characters`;

  return (
    <TextField
      label="Meeting transcript"
      placeholder="Paste your meeting transcript here..."
      multiline
      minRows={10}
      fullWidth
      value={value}
      disabled={disabled}
      inputProps={{ maxLength: TRANSCRIPT_CHAR_LIMIT }}
      onChange={(event) =>
        onChange(event.target.value.slice(0, TRANSCRIPT_CHAR_LIMIT))
      }
      helperText={helperText}
    />
  );
};
