# Accessibility review (final milestone, 23 Nov 2026)

**Target:** WCAG 2.1 level AA. **Data:** synthetic demo data (`npm run seed:reset`).

## How it was checked
1. **Automated scan:** axe-core 4 (via `@axe-core/playwright`) with the `wcag2a`, `wcag2aa` and `wcag21aa` rule sets, run on the production build (`NODE_ENV=production`, Express serving `client/dist`) in headless Chromium at 1366 × 820.
   Pages scanned: the login page, all 10 student pages, all 10 teacher pages and both admin pages (23 pages).
2. **Layout check:** the same 22 signed-in pages at 390 × 844 (phone), with screenshots, looking for content cut off at the right edge.
3. **Code review** of the shared components (`AppShell`, `TextField`, `Alert`, charts, `Score`, tables).

## Findings and fixes

| # | Finding | Severity | Where | Fix | Status |
|---|---|---|---|---|---|
| A1 | Colour contrast 4.4 : 1 (needs 4.5 : 1) for small bold text in mint "chips" (`#1f7a55` on `#d4f1e4`) | Serious (WCAG 1.4.3) | Login page, My marks, every mint chip | `--mint-700` darkened to `#1a6b4a` in `client/src/styles.css` (≈ 5.3 : 1); the green look stays the same | **Fixed** – re-scan shows 0 violations |
| A2 | Wide tables (class analytics, teacher assignments, enter marks, student attendance, student detail) were wider than a phone screen. Because `body` hides sideways overflow on small screens, the right-hand columns (e.g. Submitted, Actions) were cut off and unreachable | Serious (WCAG 1.4.10 Reflow) | 7 tables in 5 pages | Wrapped in the existing `.table-scroll` container, so the table scrolls sideways inside its card, like the other tables already did | **Fixed** – verified at 390 px |
| A4 | Phone layout: the topbar brand and profile links lost their accessible names because their text was `display: none` (axe `link-name`), and sideways-scrolling tables could not be reached by keyboard (axe `scrollable-region-focusable`) | Serious | Every signed-in page at ≤ 860 px; every `.table-scroll` | Text is now visually hidden but still read by screen readers; every `.table-scroll` has `tabIndex=0` and a focus ring | **Fixed** – re-scan on the attendance page at 390 px shows 0 violations |
| A5 | New Attendance History: status shown as a coloured chip **with the word** (Present / Late / Absent), labelled filters, a table caption, real `<time>` dates and a polite live count ("15 classes match your filters") | – | Student → Attendance | Built in | OK – 0 violations desktop and 390 px; no sideways page overflow |
| A3 | While a lazily loaded page downloads, a "Loading…" message is shown | Info | All pages | Uses `role="status"` so screen readers announce it | OK |

**Re-test result (after fixes):** axe-core reported **0 violations** on all 23 pages; no console errors or failed API calls on any page, desktop or phone.

## What was already in place (verified)
- `lang="en"`, a **"Skip to main content"** link, landmarks (`header`, `nav`, `main`), one `h1` per page.
- Menu links use `aria-current` for the current page; the bell has an `aria-label` that includes the unread count ("Notifications, 3 unread").
- Every form field has a visible `<label>`; errors use `aria-invalid` + `aria-describedby` and appear in `role="alert"` messages.
- Loading and save messages use `role="status"` / `aria-live`.
- Charts have `role="img"` with a descriptive `aria-label`, and the same numbers are always shown in a table or text next to them.
- Scores are never colour-only: each coloured percentage carries a hidden level word (Strong / Satisfactory / Needs improvement / Remedial) for screen readers, and the PDF prints the word.
- Visible keyboard focus (`:focus-visible`) on buttons, links and inputs; buttons are real `<button>` elements.
- `prefers-reduced-motion: reduce` turns off all animations and transitions.

## Known limitations
- Automated tools find roughly a third to a half of accessibility problems. A full manual test with NVDA/JAWS and keyboard-only use by the team is still recommended before a real school uses the app.
- Chart tooltips (Recharts) appear on mouse hover only; the same values are available in the tables beside each chart.
