# Readable theme polish — design

**Date:** 2026-12-11  
**Status:** implemented  
**Scope:** ELEKS brand preserved + softer surfaces/readability (options 1+2)

## Changes

1. Load Inter font in `frontend/index.html`.
2. Improve typography in `eleks-theme.tsx` (shared fontFamily, readable line-heights).
3. Soften light/dark `background`, `text.secondary`, and `secondary` while keeping ELEKS primary blues.
4. Add `CssBaseline` in `EleksUIThemeProvider` so body uses theme colors.
5. Keep `index.css` minimal (no hard-coded brand colors).
