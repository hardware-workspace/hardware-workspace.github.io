# Latest handoff

## 29 December 2026 — Move Excel export filter bar above checklists & increase checklist height

Moved the `Status` / `Priority` / `Critical` / `Overdue only` / `Dates` filter bar above the `Project` / `Product` / `Assignee` 3-column grid in `ExcelExportModal` (`src/App.tsx`), matching the top-down filtering flow, and increased checklist height from `max-h-44` to `max-h-60 sm:max-h-64`.

## 29 December 2026 — Simplify Excel export checklist column header (remove confusing `All (N)` checkbox)

Removed the duplicate `All (N)` checkbox in `ExcelExportModal`'s `renderChecklistColumn` (`src/App.tsx`), replacing it with a clear header badge (`All included` vs `k selected`) and a plain count label (`N available` / `Showing X of N` / `X checked`) next to `Select all` / `Check matches (X)`.

## 29 December 2026 — Make Excel export lower filters drive upper selection checklists

Updated `ExcelExportModal` in `src/App.tsx` so the lower filter bar (`Status`, `Priority`, `Critical`, `Overdue only`, `Dates`) actively filters the upper `Project`, `Product`, and `Assignee` checklists (`upperFilteredTasks` -> `projectTaskCounts` / `productTaskCounts` / `assigneeTaskCounts`). Each row displays its live matching task count, zero-count unselected items are hidden when filters narrow the set, and already-checked items remain visible with `0` so nothing disappears silently.

## 29 December 2026 — Expand Excel export modal filters & quick selection controls

Enhanced `ExcelExportModal` in `src/App.tsx` and `filterTasksForExcelExport` in `src/excelExport.js` (with tests in `src/excelExport.test.js`):
- Added Excel-style selection controls to each `Project`, `Product`, and `Assignee` column: `All (N)` checkbox row (resets to unfiltered), `Select all` / `Check matches (N)` action (checks visible items matching search), search clear button, `Selected` view toggle (shows only checked items), and `Clear` link.
- Added task-level filter pills below the columns (each with an `All` button): **Status** (`Backlog`, `In Progress`, `Blocked`, `Done`), **Priority** (`P1–P4`), **Criticality** (`Critical`, `High`, `Medium`, `Low`), **Overdue only**, optional **Dates** range (`From` → `To`), and **Reset all filters**. Pre-populates active page filters when opened from the filter bar.
- Tightened modal vertical spacing (`max-h-44` checklists, `max-h-[92dvh]`) to fix the bottom row being clipped vertically.

## 27 December 2026 — Pre-export filter modal for Excel (`.xlsx`) export

Added `ExcelExportModal` in `src/App.tsx` and pure helper `filterTasksForExcelExport` in `src/excelExport.js` (with tests in `src/excelExport.test.js`). Clicking **Export Excel** (filter bar, Gantt **By Assignee** row icon, or Team Workload member card icon) now opens a filter modal pre-populated with active filters, letting users multi-select **Project**, **Product** (cascades from selected projects), and **Assignee** (including `Unassigned`), toggle **Include completed (Done) tasks**, search each column, see the live matching task count, and download the filtered `.xlsx` workbook.

## 27 December 2026 — Add zero-dependency Excel (`.xlsx`) export

Added native styled `.xlsx` export in `src/excelExport.js` (zero external dependencies; `npm` registry TLS is blocked in this environment, so a minimal OOXML ZIP writer builds valid Excel workbooks offline with ~6.8 kB gzipped overhead). Features two sheets:
- **`Tasks`**: UI-matching headers (`Task #`, `Project`, `Product`, `Task Title`, `Details`, `Assignee`, `Priority`, `Criticality`, `Weight`, `Status`, `Start Date`, `Due Date`, `Completed Date`, `Planned Days`, `Actual Days`, `Blocked Days`, `Overdue`, `Depends On`, `Blocked Reason`, `Full Task ID`), frozen header row, AutoFilter, auto-fitted column widths, zebra striping, status/criticality/overdue colors, `inlineStr` cells (formula-injection safe), and a `TOTAL` row with live `COUNTA`, `SUM`, and `COUNTIF` formulas.
- **`Summary`**: scope/filter/date header plus Status Breakdown (live `COUNTIF` formulas), By Assignee, and By Project / Product tables.

Wired into `src/App.tsx` in three places:
1. Main filter bar (`Export Excel` button beside `Clear` — exports `filteredTasks` with smart filename/scope label).
2. Gantt **By Assignee** header rows (per-assignee `FileSpreadsheet` icon button).
3. Team Workload member cards (per-member `FileSpreadsheet` icon button).

Added `src/excelExport.test.js` (registered in `scripts/check-focused.mjs`). Verified locally: `npm.cmd run check:focused` (all 6 suites), `npm.cmd run build`, and .NET `ZipFile` + `[xml]` validation of all 7 OOXML entries inside a generated `.xlsx` file passed. Publishing Frontend / GitHub Pages to Hardware (`hardware-workspace/hardware-workspace.github.io`).

## 27 December 2026 — Show Project & Product badges on Gantt By Assignee task rows

Updated `GanttView` (`renderTaskRow`) in `src/App.tsx` so that when `ganttGroupBy === 'assignee'`, each task row shows its related **Project** (indigo badge, from `productLines`) and **Product** (teal badge, from `projects`) separated by `/` right above the task title, with proper ellipsis truncation (`block truncate`) and full names in both the row label and timeline bar hover tooltips. Increased base `rowHeight` only in `assignee` mode (`84 * rowZoom` vs `68 * rowZoom`) and changed the details clamp to `line-clamp-1` in `assignee` mode (`py-1.5`) so rows stay cleanly aligned without clipping; SVG dependency wire coordinates continue to derive from `rowHeight`. Verified locally: `npm.cmd run check:focused` (all 5 suites) and `npm.cmd run build` passed. Publishing together with the 21 December 2026 resilience hardening changes to Hardware (`hardware-workspace/hardware-workspace.github.io`, Frontend / GitHub Pages).

## 21 December 2026 — Resilience fix for hung Supabase / stuck splash screen & DB polling load

Diagnosed the stuck `"Checking workspace access..."` screen on 21 December 2026: `xqhxjolkaqqxqblqvrwg` Postgres temporarily timed out (~10:30–10:36 Cairo) while Auth GoTrue and GitHub Pages stayed `200 OK`; Postgres recovered on its own by 10:44 (~125ms). Hardened the app locally (not yet pushed/deployed):
- Added shared `withTimeout`, `isTransientError`, and `computeBackoffDelay` helpers in `src/requestTimeout.js`.
- Updated `src/accountAccess.js` to enforce a 12s total deadline, run `users` and `is_system_admin` in parallel, retry one transient `users` failure (never retrying auth/permission errors), classify `57014`/5xx/network errors as transient (`ACCESS_TRANSIENT`), and degrade timed-out `is_system_admin` checks to `false`. Extended `src/accountAccess.test.js`.
- Updated `src/AuthGate.tsx` and `src/PcbSplashLoader.tsx` (`src/auth.css`) with a 4s slow-connection hint + escape buttons (`Retry now`, `Back to sign in`), a 15s watchdog against stalled auth initialization/browser locks, a `Retry connection` / `Sign out` alert when access fails transiently, timeout-guarded `signOut`, and protection so transient background token-refresh errors do not kick out an already-loaded workspace.
- Updated `src/sharedWorkspace.ts` via extracted `src/workspaceSync.js` (`createWorkspaceSyncController`) to pause polling when `document.hidden`, wake on `visibilitychange`/`focus`/`online`, increase healthy polling from `3s` to `5s` with recursive `setTimeout` and exponential backoff up to `60s` on errors, enforce timeouts on reads (`15s`) and saves (`20s`) with stale-operation ID guards so `running` cannot deadlock, and expose `retryLoad()`. Added 8 automated tests in `src/workspaceSync.test.js` and registered it in `scripts/check-focused.mjs`.
- Updated `src/App.tsx` to skip hidden-tab `task_assignee_directory` polls, add in-flight guard + `10s` timeout, and show `workspace.status` + `Retry now` on the initial loading view.
- Added `.github/workflows/health-check.yml` (every 6 hours + manual trigger) to probe GitHub Pages, Supabase Auth health, and Supabase Postgres responsiveness (`200|401|403` pass; timeouts/5xx fail).
- Verified: `npm.cmd run check:focused` (all 5 suites incl. `workspace sync`), `npm.cmd run build`, and local browser verification against a mock hanging Supabase server (confirmed 4s slow-connection hint with `Retry now`/`Back to sign in`, automatic ~12s timeout exit to the alert banner with `Retry connection`/`Sign out`, and both escape buttons returning cleanly to sign-in with zero console errors). Temporary mock and dev servers were stopped. Not pushed or deployed yet (awaiting user confirmation of what/where to deploy).

## 6 December 2026 — Keep Gantt Today indicator synced with Cairo date

Replaced the static module-level `TODAY_CAIRO` constant in `src/App.tsx` with `getTodayCairo()` and a `useTodayCairo()` hook that refreshes on a 30-second interval, window `focus`, and `visibilitychange` (updating React state only when the `Africa/Cairo` `YYYY-MM-DD` date changes). Updated `GanttView` (Today line/badge, day header highlight, `Jump to Today`, and period window calculation), `TeamWorkloadView`, `isTaskOverdue`, and task date initializers/exports so long-lived open tabs stay aligned with `GanttClock`. `npm run check:focused` and `npm run build` passed. (Note: `src/App.tsx` also contained pre-existing uncommitted `ganttGroupBy` / `renderTaskRow` changes from the working tree.)

## 25 November 2026 — Add browser tab favicon

Added a custom hardware-themed SVG favicon at `public/favicon.svg` and linked it in `index.html` (`<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`) so browser tabs display an icon instead of the default globe. `npm run build` passed.

## 25 November 2026 — Remove Excel Workbook Importer section from Settings

Removed the `Excel Workbook Importer` (`Communication_TeaM_Test_updated.xlsx`) / `Open Dry-Run Review Report (175 Tasks)` card and its `1. Excel Import (17 Rules)` sub-tab from `SettingsView` in `src/App.tsx`, defaulting `subTab` to `'lines'` and renumbering the remaining Settings sub-tabs (`1. Projects & Products`, `2. Users & Roles`, `3. Email delivery`). `npm run check:focused` and `npm run build` passed.

## 18 November 2026 — Notification bell popover visible again

The bell's dropdown never appeared because the top `<header className="workspace-header …">` in `src/App.tsx` carried `overflow-hidden` (added with the circuit-board banner in `e2bbb80`), which clipped the absolutely positioned popover that hangs below the header. Removed `overflow-hidden` from the header (both decorative banner layers use `inset-y-0` and stay inside it) and added `top-full` to `.notification-popover` so it anchors directly under the bell instead of the wrapper's static position. Mobile styling (`position: fixed; top: 110px`) in `src/index.css` still overrides it. `npm run check:focused` and `npm run build` passed. Commit `3402446` was pushed to `main`; `npm run deploy:verify` confirmed production serves that commit and its JavaScript entrypoint.

## 17 November 2026 — Gantt dependency wires over task bars + remove single-assignee task lock

1. **Gantt wire z-index raised** (`src/App.tsx`): Changed the dependency SVG overlay div from `z-15` to `z-25` so dependency connector wires render *above* task bars (which sit at `z-15`), while still staying below dragging bars (`z-30`). The overlay already has `pointer-events-none`; unlink `×` buttons inside remain interactive via `pointer-events-auto`.

2. **Single-assignee lock removed** (`src/App.tsx`, lines ~1596–1600): Deleted the guard that blocked changing a task's `assignee_id` when the product had exactly one assignee (`'Product has one assignee'` toast). The product's single assignee still pre-fills new tasks as the default, but users can now freely change any task's assignee after creation.

## 16 November 2026 — Default Gantt task sorting by start date

Changed the default Gantt task sort order (`taskSort` in `GanttView`, `src/App.tsx`) from `'position'` (`Manual order`) to `'start_date'` (`Start date`), and placed `Start date` first in both Gantt sort dropdowns.

## 16 November 2026 — Multiple task dependencies (multiple prerequisites & dependent tasks)

Added support in `src/App.tsx` for linking a task to multiple prerequisite tasks (`Starts after`) and multiple dependent follow-up tasks (`Next tasks`). Tasks now schedule and auto-cascade after the latest effective end date across all linked prerequisites, require all prerequisites to be `Done` before transitioning to `Done`, render individual Gantt SVG dependency wires (with per-wire `×` unlinking and additive `●` drag-to-link), and allow adding/unlinking multiple prerequisites in `TaskDetailDrawer` and `NewTaskModal` while preserving full compatibility with `save_shared_workspace` and `create_task_from_note`.

## 16 November 2026 — Blocked tasks no longer count toward daily weight totals

Excluded `status === 'blocked'` tasks from both daily-weight calculations in `src/App.tsx`: the Gantt Daily Person Capacity Overlay (`dailyOverlayData`) now skips them like done tasks, so they add nothing to per-assignee totals, the all-assignee day total, the busiest-member max, or the tooltip task lists; Team Workload member cards' `todayWeight` badge also ignores blocked tasks active today. `npm run check:focused` and `npm run build` passed. Commit `71fbdcd` (it also carries a pre-existing no-op line-ending normalization in `src/EmailPreferences.tsx` swept by the publisher's `git add -u`) was pushed to `main`; `node scripts/verify-deployment.mjs` confirmed production serves that commit and its JavaScript entrypoint. Next step: take the user's next request.

## 16 November 2026 — Gantt Hide/Show Done tasks toggle

Added a persistent `Hide Done` / `Show Done` toggle button (showing the done task count on desktop, compact label on mobile) in the Gantt `TASKS` sticky header column (`src/App.tsx`), filtering `status === 'done'` tasks in `GanttView` (`localStorage` key `gantt-hide-done-tasks`) with an interactive restore prompt in the empty state.

## 16 November 2026 — Native Interactive Smith Chart Module

Upgraded Tool 4 (`src/SmithChartTool.tsx`) from a frame-only wrapper to a full native interactive RF Online Smith Chart & impedance-matching workspace (`Interactive Smith Chart`), while preserving an optional tab to view the embedded `onlinesmithchart.com` frame or open the site externally. Implemented interactive SVG Z/Y/VSWR/constant-Q contours, hover probe coordinates, click/drag load (`DP 1`) placement, Black Box load sliders, cascading matching network components (series/shunt `C`, `L`, `R`, transmission lines, open/shorted stubs, ideal transformers) with real-time sliders, frequency span dispersion curves, one-click analytical L-network match synthesis, and a full `DP 1..N` RF metrics table.

## 16 November 2026 — Header zoom layout and Smith chart

The header now uses wrapping groups and a responsive two-column/single-column layout so brand, navigation, task counts, and actions reflow when browser zoom changes. Added Online Smith Chart as Tool 4 in an embedded, sandboxed frame with a direct full-page link. Commit `5e2b94e` was pushed and verified live via `node scripts/verify-deployment.mjs`.

## 16 November 2026 — Private Notes and task conversion

Added a third Tools section, Notes, with create/edit/delete and a Convert to Task action. Notes use `public.personal_notes` with owner-only RLS. Conversion opens the existing task form with a short generated title, the full note in its description, and the note owner preselected as assignee; that choice can be changed. Members use a narrow `create_task_from_note` RPC because general shared-workspace task creation remains restricted. Viewers can manage private notes but remain unable to create shared tasks. Notes are retained after conversion. Added `src/PersonalNotes.tsx`, `src/noteTitle.js`, `supabase/migrations/202611160001_personal_notes.sql`, and scoped wiring in App/Tools. Fixed Windows paths in `scripts/db-migrations.mjs` and added guarded handling for verified older migrations. `npm run check:focused`, `npm run build`, and title examples passed. Database migration status/plan/deploy passed; production RLS, grants, and function existence were checked read-only. Frontend commit `c2fad6b` was pushed to `main`; `npm run deploy:verify` confirmed production serves it and its JavaScript entrypoint. Next step: take the user's next request.

## 15 November 2026 — Clock hierarchy

Enlarged the Gantt time to 3xl/4xl and placed it above the smaller date, aligned right. The time retains the white-to-cyan gradient; Cairo formatting is unchanged. `npm run build` and diff check passed. Commit `b3d4eac` was pushed to `main`; `npm run deploy:verify` confirmed production serves it and its JavaScript entrypoint. Next step: take the user's next request.

## 15 November 2026 — Larger Gantt clock

Restyled the Gantt clock to match the Dashboard heading: 2xl/3xl bold sans-serif text with the same white-to-cyan gradient, removing its tiny bordered badge. Date/time formatting and Cairo timezone remain as before. `npm run build` passed. Commit `28e85b4` was pushed to `main`; `npm run deploy:verify` confirmed production serves it and its JavaScript entrypoint. Next step: take the user's next request.

## 15 November 2026 — Gantt date and time

Added a live Cairo date/time readout to the Gantt controls, formatted day/month/year and 12-hour time with seconds and AM/PM. It updates once per second within its own component and cleans up its timer. `npm run build` passed; a fixed-time check produced `15/11/2026 03:04:05 PM`. Commit `3ef2658` was pushed to `main`, and `npm run deploy:verify` confirmed production serves it and its JavaScript entrypoint. Next step: take the user's next request.

## 15 November 2026 — Calculator layouts

The scientific calculator now has three selectable layouts: Classic (ES-style), Explorer (EX-style), and Modern (CW-style). The scientific keys are reordered per layout, the latter two have direct engineering shortcuts, the calculator has larger keys and more room, and the selected layout persists locally. The existing math engine and computation state are shared across layouts. Changed `src/ScientificCalculator.tsx`, added `src/ScientificCalculator.css`, and widened its Tools panel in `src/HardwareToolsView.tsx`. `npm run check:focused` and `npm run build` passed. Commit `1e487b1` was pushed to `main`; `npm run deploy:verify` confirmed production serves that commit and its JavaScript entrypoint. Next step: take the user's next request. Historical details below remain for reference.

## Request and result

Latest request: removed the empty scratchpad hint, added pen and eraser cursors, and made Enter in the Vout input calculate Vout (`src/HardwareToolsView.tsx`). Build and live deployment must be verified against the latest commit.

Previous: added an interactive freehand sketchpad under the Voltage Divider Calculator with Pen/Eraser tools, ink colors, stroke widths, Undo/Clear, and expandable grid height.

Previous: added the full Casio/mathda-style `<ScientificCalculator />` module (`src/ScientificCalculator.tsx`) as the second tool inside the Tools tab (`src/HardwareToolsView.tsx`), complete with mint/dark LCD tape display, `SHIFT`/`ALPHA`/4-way D-pad/scientific & numeric keypads, 2-arg functions, complex & polar math, fractions (`S⇔D`), `ENG`, `° ' ”`, `FACT`, `CONST`, `CONV`, `STO`/`RCL`, calculus (`deriv`, `integrate`, `sum`, `prod`), and numeric/analytical `SOLVE`.

Previous: added a new "Tools" tab in `src/App.tsx` (desktop header & mobile bottom nav) with the Voltage Divider Calculator in `src/HardwareToolsView.tsx` supporting schematic display, Ω/kΩ/MΩ unit conversion, 4-way solving (`Vs`, `R1`, `R2`, `Vout`), orange target field indicator, and live circuit operating point stats.

Previous: replaced the repeated `header-circuit.jpg` background in the Sign-In left story panel (`src/AuthGate.tsx`, `src/auth.css`) with the looping video `src/assets/vid.mp4` (`<video className="auth-story-video" autoPlay loop muted playsInline />`) faded with a gradient mask and dark shade, while keeping `<CircuitElectricityOverlay />` layered on top.

Previous: added a live animated PCB circuit-trace electricity overlay (`<CircuitElectricityOverlay />` in `src/CircuitElectricityOverlay.tsx`, styled in `src/auth.css`) to the Sign-In left story panel (`src/AuthGate.tsx`) with glowing cyan electricity surges racing along 45-degree PCB traces, pulsing solder vias, and fixed background image scaling (`background-size: 380px auto`) so the circuit backdrop stays sharp on tall screens.

Previous: replaced the static glowing cyan dot in the header badge and section banners with `<SignalPulse />` (`src/SignalPulse.tsx`, styled in `src/index.css`), an animated hardware logic-analyzer / oscilloscope digital square-wave trace scrolling across a dashed reference grid with a pulsing sample probe. Applied in `src/App.tsx`, `src/Dashboard.tsx`, `src/AccountSettings.tsx`, `src/AdminPage.tsx`, and `src/AuthGate.tsx` (`src/auth.css`).

Previous: spread fading circuit-trace imagery across the entire website and blended the theme with it (`src/index.css`, `src/auth.css`, `src/App.tsx`, `src/Dashboard.tsx`, `src/AccountSettings.tsx`, `src/EmailPreferences.tsx`, `src/AdminPage.tsx`). Added reusable CSS utilities (`.circuit-banner`, `.circuit-card`, `.circuit-strip`, `.circuit-drawer-header`, `.circuit-modal-header`) plus ambient bottom-corner circuit watermarks and radial cyan/indigo/teal glows on `.workspace-shell` and `.workspace-main`. Applied them to the Auth login page, top header (both left and mirrored right accents), filter and Gantt toolbars, Gantt group rows, Dashboard overview banner and stat/chart cards, Kanban toolbar and columns, Team workload banner and member cards, Settings/Account/Email panels, Task detail drawer, Modal, and Admin page. Follow-up: styled secondary action controls inside `.circuit-banner` headers (`Export CSV` and `Refresh` in `src/AdminPage.tsx`, plus the project filter and `My tasks` button in `src/Dashboard.tsx`) as dark frosted-glass buttons with cyan borders/icons and explicit readable text so they no longer inherit white text on a white background.

Previous: replaced the header brand (gradient Layers icon tile) with a circuit-board photo anchored top-left of `<header className="workspace-header">` in `src/App.tsx`. The image is `src/assets/header-circuit.jpg` (cropped from a user upload to remove a Google Lens overlay icon), imported via Vite, drawn as an absolute background layer (460px, max 70% width) with a CSS `mask-image` gradient that fades to transparent on the right. The "CommTeam Task Manager" title stays. Follow-up (`eb58b4e`, live-verified): the white title was unreadable over the bright traces, so the image layer now has a dark left-to-right overlay, and the title sits on one line in a dark frosted-glass chip (cyan ring/glow, cyan dot) with white→cyan gradient text. Initial banner commit `e2bbb80`.

Previous: replaced the native HTML5 drag-and-drop with a pointer-event-based custom drag system for project and product rows. Now when you grab the ⠿ grip handle, a floating card follows your cursor showing the item type (Project/Product) and name in a dark rounded pill with a pop-in animation. The source row fades to 30 % opacity with a dashed outline. As you hover over other rows, the target row highlights with an indigo (project) or teal (product) top-border accent and glow. Releasing over a target row reorders; releasing elsewhere cancels. All CSS is in `src/index.css` (`.group-drag-floating-card`, `.drag-drop-target-project`, `.drag-drop-target-product`). The cursor is forced to `grabbing` globally during drag. Committed `253d5f2`.

Before that: admin rename showed "The account service is unavailable…". Verified the `admin-users` Edge Function IS deployed (returns its own 401 JSON). The message was a misleading fallback: `functions.invoke` hides non-2xx bodies in `error.context`. `src/AdminPage.tsx` now reads that body and shows the real reason (commit `c3e05ad`). Also fixed a stray Windows-1252 byte in the "Delete user…" button. Next step: get the real error text from the user; if it is the 403 "System administrator accounts…" guard, that is intentional server-side protection.

Before that: removed the "Rows 100% (Alt+Shift+Wheel)" hint from the Gantt controls bar (Alt+Shift+Wheel row zoom still works).

Before that: added text labels (Total, Done, In Progress, Blocked, Backlog, Overdue) beside each number in the compact header count pill in `src/App.tsx`.

Before that: added a compact single-row Gantt controls bar next to `Show Gantt controls` when the Gantt is in expanded / hidden-controls mode in `src/App.tsx` (Expand/Collapse All, Jump to Today, Week/Month/Quarter/Year period switch, Sort tasks, Dependencies toggle, and Zoom slider).

Earlier work: combined `Hide Gantt controls` and `Expand Gantt` into one toggle button on the top-left of the Gantt controls bar, removed the `Cairo · Weekend hours optional` badge from the top header, replaced the 6-card KPI strip with compact header numbers, and added the read-only 4-digit product number (`itemNumber`) to the `Edit product` modal.

## Scope and verification

- Modified `src/App.tsx` and these short memory files. No schema or production records were directly changed.
- `npm run check:focused`, `npm run build`, and a whitespace-aware diff check passed.
- GitHub commit and Pages deployment: check `git log -1` and the latest Pages workflow. Do not claim a live release without the workflow verification.
- Existing untracked user files were left untouched.

## Exact next step

Take the next user request. Read `AGENTS.md` and the short memory files, then inspect only relevant code.
