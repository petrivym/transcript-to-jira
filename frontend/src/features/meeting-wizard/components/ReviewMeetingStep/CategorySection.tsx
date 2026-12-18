import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Typography,
} from '@eleks-ui/components';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { ReactNode } from 'react';

interface CategorySectionProps {
  title: string;
  count: number;
  emptyMessage: string;
  children: ReactNode;
  /** DOM id used for in-page navigation. */
  id?: string;
  /** When true, section header toggles expand/collapse. */
  collapsible?: boolean;
  /** Controlled expanded state for collapsible sections. */
  expanded?: boolean;
  /** Called when a collapsible section is toggled. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Initial open state when uncontrolled. */
  defaultExpanded?: boolean;
}

export const CategorySection = ({
  title,
  count,
  emptyMessage,
  children,
  id,
  collapsible = false,
  expanded,
  onExpandedChange,
  defaultExpanded = true,
}: CategorySectionProps) => {
  const heading = `${title} (${count})`;
  const body =
    count === 0 ? (
      <Typography variant="body2" color="text.secondary">
        {emptyMessage}
      </Typography>
    ) : (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {children}
      </Box>
    );

  const sectionSx = {
    scrollMarginTop: 72,
  } as const;

  if (!collapsible) {
    return (
      <Box
        id={id}
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, ...sectionSx }}
      >
        <Typography variant="h6" component="h3">
          {heading}
        </Typography>
        {body}
      </Box>
    );
  }

  const panelId =
    id ?? `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-panel`;
  const isControlled = expanded !== undefined;

  return (
    <Accordion
      id={id}
      disableGutters
      expanded={isControlled ? expanded : undefined}
      defaultExpanded={isControlled ? undefined : defaultExpanded}
      onChange={(_event, nextExpanded) => {
        onExpandedChange?.(nextExpanded);
      }}
      sx={sectionSx}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        aria-controls={`${panelId}-content`}
        id={`${panelId}-header`}
        sx={{
          cursor: 'pointer',
          '& .MuiAccordionSummary-content': { my: 1.5 },
        }}
      >
        <Typography variant="h6" component="h3">
          {heading}
        </Typography>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0 }}>{body}</AccordionDetails>
    </Accordion>
  );
};
