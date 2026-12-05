# Architecture and State

## Mandatory: Ownership Boundaries

| Owner | Responsibility |
| --- | --- |
| `AppShell` | Boot flow, active full-screen mode, global encounter coordination, persistent encounter themes, message priority, and the single `HotlineDevice`. |
| `Desktop` | Ordinary windows, Applications and Shell details, focus/minimize/restore, taskbar/tray, desktop triggers, and the full-screen Control Desk overlay. |
| `Window` | Shared draggable chrome, viewport clamping, position retention, CRT entry/exit, and individual window actions. |
| `ModeRouter` / `ModeRegistry` | Full-screen mode selection and loading. Applications and Shell do not move into this router. |
| Encounter components | Existing interaction state, secondary windows, desktop effects, completion, and cleanup. Do not replace the desktop with a duplicate environment. |
| Content services and shared contract | Same-origin request paths, shape validation, and upload limits. Keep credentials and binding access server-side. |

Reuse these boundaries; do not add a second router, window manager, global store,
terminal framework, or notification layer to solve a local problem.

## Mandatory: Windows and Navigation

- Normal windows use `Window`, including encounter windows where currently used.
  Drag with pointer events and frame-batched visual movement; retain position
  across minimize/restore and clamp growing content safely into the viewport.
- Minimize and close affect only their intended window. Do not turn a secondary
  window action into dismissal of the whole encounter.
- Entry animations do not replay on focus, ordinary re-render, or drag. Complete
  exit once without briefly showing the window again before unmount.
- Pointer desktop icons retain select-then-double-click behavior; touch icons
  open on one tap. Explorer folders also open on one click at narrow widths.
  Reuse `src/shared/desktopInput.js` rather than duplicating detection/sequences.
- System status stays below windows. Keep taskbar tabs as restore controls,
  without extra close buttons unless requested.

## Mandatory: Applications, Shell, and Arcade

- Applications retains category folders, then project folders, with a text-first
  connector tree, boxed +/- expanders, address/status chrome, and an Up action.
  Keep the collapsible mobile tree and one unified project details view with
  description, technologies, links, notes, and previews.
- Folder tiles share one folder icon; project details can override their icon.
  Preserve large, frameless right-pane icons and square beveled controls.
  Accept content-driven public/R2 paths with existing fallbacks. Do not invent icons.
- Control Desk can add/edit/delete categories and projects, including starting
  from an empty category list. Confirm destructive populated-category removal.
- Shell remains one primary command window plus separate project/detail windows.
  Keep white-on-black CMD styling, bounded scrolling, command aliases, and ASCII
  headers. Typing sequences must not restart when input, focus, or position changes.
- When an encounter launches, preserve the primary-Shell close sequence and other
  desktop terminals. Do not expose hidden admin/personal commands in public hints.
- Arcade retains cabinet navigation, both rooms, control-deck actions, discoveries,
  and session-scoped progress. Preserve Desktop/Arcade keyboard Konami and the
  existing mobile A A B B deck sequence; do not revive removed terminal triggers.
- Snake uses the cabinet screen and deck controls, wraps at walls, and loses on
  self-collision. Preserve its current timing and score behavior.

## Mandatory: Content and State

- Hosted D1 content is authoritative when present and valid; bundled JSON is a
  fallback, not an automatic migration or publish source.
- Use existing content-update events and shared contract. Do not silently change
  schemas, IDs, aliases, fallback order, or identity-preserving content updates.
- Keep draft, saved, and invalid raw JSON states distinct. Backup exports include
  unsaved edits, but invalid JSON must be fixed before export. No background sync.
- Use immutable updates for editor/reducer state; preserve untouched branch
  identity where supported. Test nested arrays, deletions, and empty collections.
- Closing an encounter preserves its intentional lasting theme/effects until the
  existing restore/reboot action. Do not apply one encounter's rules to all.

## Recommended: Composition

Prefer focused function components, small pure reducers/helpers, and local state.
Extract duplicated behavior with a real shared contract, not merely similar
markup. Keep content data out of presentation components. Use composition and
existing callbacks before introducing context, prop relays, or new abstractions.

Derive values from existing state instead of storing another synchronized copy.
Use Effects for external synchronization, not user actions or render-time derived
values. Keep JavaScript shapes explicit through clear names, boundary validation,
and small JSDoc annotations when useful; do not add a type framework by default.
