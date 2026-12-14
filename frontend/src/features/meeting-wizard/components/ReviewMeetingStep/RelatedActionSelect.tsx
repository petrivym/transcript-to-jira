import { MenuItem, TextField } from '@eleks-ui/components';

export type ActionLinkOption = {
  id: string;
  summary: string;
};

interface RelatedActionSelectProps {
  options: ActionLinkOption[];
  onSelect: (actionId: string) => void;
  ariaLabel: string;
  compact?: boolean;
}

export const RelatedActionSelect = ({
  options,
  onSelect,
  ariaLabel,
  compact = false,
}: RelatedActionSelectProps) => {
  if (options.length === 0) {
    return null;
  }

  return (
    <TextField
      select
      label="Link to action"
      size="small"
      fullWidth={!compact}
      value=""
      onChange={(event) => {
        const actionId = event.target.value;
        if (actionId) {
          onSelect(actionId);
        }
      }}
      helperText={
        compact
          ? undefined
          : 'Moves this item into the selected action’s Related Context.'
      }
      inputProps={{ 'aria-label': ariaLabel }}
      sx={
        compact
          ? {
              minWidth: { xs: '100%', sm: 220 },
              flex: { sm: '1 1 220px' },
              maxWidth: { sm: 320 },
            }
          : undefined
      }
    >
      <MenuItem value="">
        <em>Select an action…</em>
      </MenuItem>
      {options.map((option) => (
        <MenuItem key={option.id} value={option.id}>
          {option.summary.trim() || `Untitled action (${option.id})`}
        </MenuItem>
      ))}
    </TextField>
  );
};
