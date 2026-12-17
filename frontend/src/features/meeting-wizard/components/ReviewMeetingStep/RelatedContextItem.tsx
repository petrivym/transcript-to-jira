import type { ReactNode } from 'react';
import { Box, Button, Chip } from '@eleks-ui/components';

interface RelatedContextItemProps {
  isAdded: boolean;
  /** Human-readable item name used in button accessible labels. */
  itemLabel: string;
  onAdd: () => void;
  onRemove: () => void;
  children: ReactNode;
}

/** Add / Remove controls shown above one Related Context item. */
export const RelatedContextItem = ({
  isAdded,
  itemLabel,
  onAdd,
  onRemove,
  children,
}: RelatedContextItemProps) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        minHeight: 32,
      }}
    >
      {isAdded ? (
        <Chip label="Added" size="small" color="success" variant="outlined" />
      ) : (
        <span />
      )}
      {isAdded ? (
        <Button
          size="small"
          variant="text"
          color="inherit"
          onClick={onRemove}
          aria-label={`Remove ${itemLabel} from this action`}
        >
          Remove
        </Button>
      ) : (
        <Button
          size="small"
          variant="outlined"
          onClick={onAdd}
          aria-label={`Add ${itemLabel} to this action`}
        >
          Add
        </Button>
      )}
    </Box>
    {children}
  </Box>
);
