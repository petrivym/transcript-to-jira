import { MenuItem, TextField } from '@eleks-ui/components';
import type { AssigneeCandidate } from '../../../../shared/api';

const UNASSIGNED_VALUE = '__unassigned__';

interface AssigneeSelectProps {
  id?: string;
  value: AssigneeCandidate | null;
  /** Users that can be chosen (all Jira users in Step 2, project-assignable in Step 3). */
  users: AssigneeCandidate[];
  /** Ambiguous matches: listed first and the field asks for confirmation. */
  candidates?: AssigneeCandidate[];
  disabled?: boolean;
  /** Warning-colored highlight (not an error) with the reason below the field. */
  warning?: string;
  helperText?: string;
  ariaLabel?: string;
  onChange: (user: AssigneeCandidate | null) => void;
  onFocus?: () => void;
}

export const AssigneeSelect = ({
  id,
  value,
  users,
  candidates = [],
  disabled = false,
  warning,
  helperText,
  ariaLabel,
  onChange,
  onFocus,
}: AssigneeSelectProps) => {
  const options: AssigneeCandidate[] = [];
  const seen = new Set<string>();
  const push = (user: AssigneeCandidate) => {
    if (!seen.has(user.accountId)) {
      seen.add(user.accountId);
      options.push(user);
    }
  };
  candidates.forEach(push);
  users.forEach(push);
  // Keep the current value selectable even before the user list has loaded.
  if (value) {
    push(value);
  }

  const needsConfirmation = candidates.length > 0 && !value;
  const selectValue = value
    ? value.accountId
    : needsConfirmation
      ? ''
      : UNASSIGNED_VALUE;
  const highlighted = Boolean(warning) || needsConfirmation;

  return (
    <TextField
      select
      id={id}
      label="Owner"
      fullWidth
      disabled={disabled}
      value={selectValue}
      color={highlighted ? 'warning' : undefined}
      focused={highlighted ? true : undefined}
      onFocus={onFocus}
      helperText={
        warning ??
        (needsConfirmation
          ? 'Multiple Jira users match this owner. Confirm the correct person or choose Unassigned.'
          : helperText)
      }
      onChange={(event) => {
        const next = event.target.value;
        onChange(
          next === UNASSIGNED_VALUE
            ? null
            : (options.find((user) => user.accountId === next) ?? null),
        );
      }}
      inputProps={ariaLabel ? { 'aria-label': ariaLabel } : undefined}
    >
      {needsConfirmation && (
        <MenuItem value="" disabled>
          <em>Select the correct person…</em>
        </MenuItem>
      )}
      <MenuItem value={UNASSIGNED_VALUE}>Unassigned</MenuItem>
      {options.map((user) => (
        <MenuItem key={user.accountId} value={user.accountId}>
          {user.displayName}
        </MenuItem>
      ))}
    </TextField>
  );
};
