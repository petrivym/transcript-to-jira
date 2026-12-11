---
name: ui-design-best-practices
description: Senior UI/UX design engineering and best practices for React, TypeScript, and ELEKS UI (@eleks-ui/components, @eleks-ui/theme). Covers visual hierarchy, spacing systems, 5-state UI completeness, accessible forms, responsive layouts, and rendering performance. Use whenever designing, building, or polishing UI views and components.
---

# UI Design & Frontend Best Practices

Build polished, accessible, enterprise-grade user interfaces by combining **Senior UI Design Principles** with **ELEKS UI** (`@eleks-ui/components` and `@eleks-ui/theme`).

---

## 1. Visual Hierarchy & Layout Architecture

### Page & Section Headings (`Heading` vs `Typography`)
- Prefer the built-in `<Heading>` component from `@eleks-ui/components` for page and section headers—it standardizes title, subtitle, breadcrumbs, right-aligned actions, and bottom dividers:
  ```tsx
  import { Button, Heading } from '@eleks-ui/components';

  <Heading
    variant="page"
    title="Transcript to Jira"
    subtitle="Review extracted action items before publishing issues to your Jira project."
    actions={<Button variant="outlined" size="small">Clear</Button>}
    divider
  />
  ```
- When using `<Typography>` directly, maintain a strict semantic heading hierarchy (`h1` → `h2` → `h3`) by pairing visual `variant` with semantic `component` (`<Typography variant="h6" component="h2">`).
- Limit line lengths for long-form text (transcripts, descriptions) to `65ch–80ch` or constrain within `<Container maxWidth="md">` / `<Container maxWidth="lg">` for comfortable reading.

### Spacing, Breakpoints & Alignment System (8px Base Grid)
- ELEKS UI uses an `8px` spacing base (`spacing: 8`), `borderRadius: 4`, and custom breakpoints (`xs: 444`, `sm: 600`, `md: 900`, `lg: 1200`, `xl: 1536`).
- Always use theme spacing multipliers in `Stack`, `Grid`, and `sx` (`spacing={1}` = 8px, `spacing={2}` = 16px, `spacing={3}` = 24px, `spacing={4}` = 32px) instead of arbitrary pixel values.
- Group related items tightly (`spacing={1}` or `spacing={1.5}`) and separate distinct sections generously (`spacing={3}` or `spacing={4}`).
- Align primary actions consistently: right-aligned in forms/dialogs (`justifyContent="flex-end"`), with the **primary action** (`variant="contained"`) placed last in reading order and secondary actions (`variant="outlined"` or `variant="text"`) preceding it.

### Theme Tokens & `useEleksUITheme` Contract
- Never hardcode hex colors (`#f5f5f5`, `#333`). Notice that `EleksUIThemeProvider` defaults to `'dark'` mode (`eleksDarkTheme`) and supports light/dark switching.
- `useEleksUITheme()` from `@eleks-ui/theme` returns `{ mode: 'light' | 'dark', toggleTheme: () => void, setTheme: (mode) => void }`—use it for theme-mode switching, and use the `sx` prop for design tokens:
  - Backgrounds: `bgcolor: 'background.default'`, `bgcolor: 'background.paper'`
  - Text: `color: 'text.primary'`, `color: 'text.secondary'`, `color: 'text.disabled'`
  - Borders & Dividers: `borderColor: 'divider'`, `<Divider />`
  - Status & interactive state tokens: `primary.main`, `primary._states.hover`, `error.main`, `error._states.hover`, `success.main`, `warning.main`, `info.main`

---

## 2. The 5-State UI Completeness Rule

Every data-driven view or section **must** explicitly design for all five states using actual exports from `@eleks-ui/components`:

| UI State | User Experience Goal | Verified `@eleks-ui/components` to Use |
|---|---|---|
| **1. Idle / Empty** | Explain what belongs here and offer a clear starting action | `SelectState` (prompt user to select an item), `FileUploadDropzone`, or custom `Stack` + `Typography` empty prompt (Note: `NoDataState` renders literal `"No [entity]"` placeholder text) |
| **2. Loading** | Preserve layout geometry and prevent layout shift (CLS) | `Skeleton`, `LinearProgress`, `CircularProgress` (Avoid `LoaderState` for data fetching—it is a logout screen displaying `"You are being logged out"`) |
| **3. Ideal / Populated** | Scannable hierarchy with clear primary/secondary actions | `Card`, `Table`, `List`, `Stack`, `Chip`, `Accordion` |
| **4. Partial / Filtered Empty** | Distinguish "no data exists" from "no matches for filter" + offer "Reset filters" | `NoResultState` (`description="No tasks match your filter"`) + reset `Button` |
| **5. Error / Degraded** | Explain what failed in plain language and provide a recovery action | `Alert` (`severity="error"` with `title` prop), `ErrorState` (`description="..."`), `NoConnectionState`, `NoAccessState` |

```tsx
import { Alert, Button, Skeleton, Stack } from '@eleks-ui/components';
import type { AsyncState } from '../types/async';
import type { ParsedJiraTask } from '../hooks/useTranscriptAnalyzer';

export function TaskPreviewList({
  state,
  onRetry,
}: {
  readonly state: AsyncState<readonly ParsedJiraTask[]>;
  readonly onRetry: () => void;
}) {
  switch (state.status) {
    case 'idle':
      return null;
    case 'loading':
      return (
        <Stack spacing={2} aria-busy="true" aria-label="Loading tasks preview">
          <Skeleton variant="rounded" height={88} />
          <Skeleton variant="rounded" height={88} />
          <Skeleton variant="rounded" height={88} />
        </Stack>
      );
    case 'error':
      return (
        <Alert
          severity="error"
          action={
            state.retryable ? (
              <Button color="inherit" size="small" onClick={onRetry}>
                Retry
              </Button>
            ) : undefined
          }
        >
          {state.message}
        </Alert>
      );
    case 'success':
      return (
        <Stack spacing={2}>
          {state.data.map((task) => (
            <TaskPreviewCard key={task.id} task={task} />
          ))}
        </Stack>
      );
  }
}
```

---

## 3. Form Design & Interaction Ergonomics

1. **Always Provide Visible Labels**: Every `TextField` and `Autocomplete` must have a clear `label`. Placeholders (`placeholder="..."`) are hints, never substitutes for labels.
   - **Select Dropdowns in ELEKS UI**: Because standalone `Select` is not exported from `@eleks-ui/components`, build select inputs using `<TextField select label="...">` composed with `<MenuItem value="...">` from `@eleks-ui/components`, or use `<Autocomplete>`.
2. **Helpful Validation Timing**:
   - Do not show red error states on untouched fields before the user has interacted with them.
   - Validate on blur or submit, and clear field errors immediately as the user corrects the input.
   - Use `error={Boolean(fieldError)}` and `helperText={fieldError ?? 'Default guidance text'}` so the layout height remains stable.
3. **Prevent Double Submission**:
   - Disable submit buttons or show a progress indicator while an async action is in flight (`disabled={!canSubmit || isSubmitting}`).
4. **Destructive Action Safeguards**:
   - Require confirmation via `<Dialog>` before discarding edited tasks, clearing a long transcript, or deleting items.

---

## 4. Accessibility (WCAG 2.1 AA) Checklist

- **Icon-Only Controls**: Every `IconButton` must include an explicit `aria-label` describing the action (e.g., `aria-label="Delete task"`, wrapped in `<Tooltip title="Delete task">`).
- **Keyboard Navigation**: All interactive workflows must be operable with `Tab`, `Shift+Tab`, `Enter`, `Space`, and `Escape`. Never attach `onClick` to a non-interactive `<Box>` or `<div>` when `<Button>` or `<CardActionArea>` should be used.
- **Focus Management**: When opening modals/dialogs or switching steps in a `<Stepper>`, ensure focus moves predictably and returns to the trigger on close.
- **Dynamic Announcements**: Use `<Alert>` or `<Snackbar>` for async status updates so screen readers announce completions and failures.

---

## 5. Performance & Security Best Practices

### Rendering & List Performance
- **Stable Keys**: Always use stable domain IDs (`key={task.id}`) when rendering lists. Never use array indices as keys for lists that can be reordered, filtered, or edited.
- **Component Granularity**: Extract list items (`<TaskRow />`) and heavy form sections into focused components so typing in one field does not re-render an entire page table.
- **Pagination & Virtualization**: Use `<TablePagination>` or `<Pagination>` from `@eleks-ui/components` when displaying large datasets (>50 rows).

### Frontend Security
- **XSS Prevention**: Rely on React's default JSX escaping. Never render untrusted transcript or external API strings via `dangerouslySetInnerHTML`.
- **File Upload Validation**: When accepting transcript files (`FileUpload` / `FileUploadDropzone`), validate file extensions, MIME types, and maximum byte size on the client before reading file contents.
- **Secret Management**: Never embed Jira API tokens or private credentials in client-side `VITE_*` environment variables or source code; route authenticated integrations through a backend proxy or secure server endpoint.
