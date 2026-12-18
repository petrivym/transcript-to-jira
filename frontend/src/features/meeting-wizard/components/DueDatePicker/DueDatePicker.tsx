import {
  AdapterDayjs,
  DatePicker,
  LocalizationProvider,
} from '@eleks-ui/components';
import dayjs, { type Dayjs } from 'dayjs';

const DATE_FORMAT = 'YYYY-MM-DD';

interface DueDatePickerProps {
  id?: string;
  /** `YYYY-MM-DD`, or null when no date is set. */
  value: string | null;
  disabled?: boolean;
  /** Original wording from the transcript (e.g. "Friday"), shown as a hint. */
  transcriptText?: string | null;
  /** Warning-colored highlight (not an error) with the reason below the field. */
  warning?: string;
  ariaLabel?: string;
  onChange: (value: string | null) => void;
  onFocus?: () => void;
}

export const DueDatePicker = ({
  id,
  value,
  disabled = false,
  transcriptText,
  warning,
  ariaLabel,
  onChange,
  onFocus,
}: DueDatePickerProps) => {
  const parsed = value ? dayjs(value, DATE_FORMAT) : null;
  const hint = transcriptText?.trim()
    ? value
      ? `Transcript said "${transcriptText.trim()}". Change the date if needed.`
      : `Transcript said "${transcriptText.trim()}". Pick the exact date.`
    : undefined;

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <DatePicker
        label="Due Date"
        format={DATE_FORMAT}
        value={parsed}
        disabled={disabled}
        onChange={(next: Dayjs | null) => {
          if (next === null) {
            onChange(null);
          } else if (next.isValid()) {
            onChange(next.format(DATE_FORMAT));
          }
          // Partially typed (invalid) dates are ignored until complete.
        }}
        slotProps={{
          field: { clearable: true, onClear: () => onChange(null) },
          textField: {
            id,
            fullWidth: true,
            onFocus,
            color: warning ? 'warning' : undefined,
            focused: warning ? true : undefined,
            helperText: warning ?? hint,
            inputProps: ariaLabel ? { 'aria-label': ariaLabel } : undefined,
          },
        }}
      />
    </LocalizationProvider>
  );
};
