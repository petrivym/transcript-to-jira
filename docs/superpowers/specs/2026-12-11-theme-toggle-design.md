# Theme toggle — design

**Date:** 2026-12-11  
**Status:** implemented  
**Approach:** B (toggle UI inside MeetingWizard only; uses Heading `actions`)

## Goal

Add a light/dark theme switcher next to the Meeting-to-Action Tracker heading, using ELEKS theme APIs, with preference persisted in `localStorage`.

## Decisions

| Topic | Choice |
| --- | --- |
| Placement | Header row beside the page `Heading` title |
| Control | `IconButton` + MUI icons (`LightMode` / `DarkMode`) |
| Theme API | Existing `useEleksUITheme()` (`mode`, `toggleTheme`) |
| Persistence | `localStorage` key `eleks-ui-theme` (`light` \| `dark`) |
| Component home | Inline in `MeetingWizard` (no new shared ThemeToggle) |
| Default | `dark` when storage is empty/invalid |

## UI behavior

- In **dark** mode: show sun (`LightMode`); click switches to light.
- In **light** mode: show moon (`DarkMode`); click switches to dark.
- Accessible `aria-label`: “Switch to light theme” / “Switch to dark theme”.
- Layout: horizontal row — heading grows, icon button aligned to the top-right of the heading block.

## Persistence behavior

- On `EleksUIThemeProvider` mount: read `localStorage.getItem('eleks-ui-theme')`.
- On `mode` change: write the same key.
- Invalid/missing value → `dark`.
- Do not throw if `localStorage` is unavailable; fall back to in-memory `dark`.

## Files to change

1. `frontend/src/components/eleks-ui/theme/provider.tsx` — init from storage + persist on change.
2. `frontend/src/features/meeting-wizard/components/MeetingWizard/MeetingWizard.tsx` — header row + `IconButton`.
3. `frontend/src/features/meeting-wizard/components/MeetingWizard/MeetingWizard.test.tsx` — assert toggle label/click (theme provider already wrapped via `renderWithProviders`).

## Out of scope

- System preference (`prefers-color-scheme`) detection.
- Shared/reusable ThemeToggle package.
- Changing default theme branding beyond current ELEKS light/dark themes.

## Success criteria

- User can toggle light ↔ dark from the wizard header.
- Preference survives full page reload.
- Existing MeetingWizard tests still pass; new assertion covers the toggle control.
