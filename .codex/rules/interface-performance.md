# Interface, Accessibility, and Performance

## Mandatory: Visual Identity

- Preserve the current Win98-inspired palette, fonts, wallpapers, textures,
  beveled borders, shadows, pixel assets, and component hierarchy. No generic
  modern cards, rounded replacements, glass effects, or new color scheme.
- New controls must fit existing window, property-sheet, terminal, or cabinet
  styling. Use established CSS variables and component styles before new tokens.
- Each encounter keeps its own interaction, assets, timing, and visual feedback.
  Do not turn distinct experiences into one generic dialog with different skins.
- Preserve retro motion, including CRT window power-on/off, press feedback, phone
  hover, and distinct encounter effects. Visible animations are always enabled at
  the owner's request: do not add OS-preference or saved-setting overrides that
  disable them. Keep final states, one-time entry guards, and animation-end cleanup.
  Pause unseen work in background tabs and minimized windows, not visible effects.
  Do not reintroduce an FX toggle. Native media animation is not controlled by CSS;
  do not claim uploaded GIFs are paused by this policy.
- Keep simulated deletion and takeover behavior visual only. Arrange multi-window
  scenes so their key animations and choices remain visible, not obscured.

## Mandatory: Responsive Interaction and Phone

- Desktop, tablet, portrait, landscape, and narrow screens are presentations of
  the same website. Keep every required action reachable without page overflow.
- Retain the compact single-row taskbar: fit tray controls, reserve the remaining
  space for horizontally scrollable task tabs, and keep the clock and mode label
  desktop-only. Keep mobile separators between the OS label, task tabs, and tray.
  The tray itself must not become a scrolling strip.
- Use existing mobile window layout, safe-area handling, keyboard accommodation,
  and scroll regions. Avoid viewport hacks that hide controls below the fold.
- Keep controls large enough for reliable touch, spaced without waste or overlap.
  Preserve compact adjacent Arcade deck buttons and on-deck Snake controls.
- Keep exactly one phone instance in `AppShell`, hidden only for Control Desk.
  The phone and bubble stay above ordinary desktop feedback layers and remain
  usable on small screens. Do not change them outside the requested scope.
- Publish action messages through the locked message helper and idle chatter
  through its lower-priority channel. Do not let idle timers overwrite actions.
- Keep taskbar-label and blank-area triggers separate. Hidden probes stay out
  of the normal keyboard tab order; actionable UI uses native buttons/links,
  visible focus, and appropriate accessible names.

## Mandatory: CSS and Resource Lifecycle

- Respect component CSS ownership and cascade order. Do not merge responsive
  blocks or remove selectors solely because a literal search finds no reference;
  check phases, content-driven variants, themes, and dynamic classes first.
- Keep focus/hover/active states. Avoid broad selectors and escalating
  `!important`; retain intentional mobile overrides unless their replacement is
  verified across the affected sizes.
- Inline styles suit measured coordinates, animation variables, and content-driven
  values already used here, not a second static styling system.
- Every listener, timeout, interval, animation frame, subscription, and observer
  needs matching cleanup. Cancel delayed actions when their owner exits.
- Keep recurring clock/status updates out of the full desktop/window render tree.
  Avoid per-frame React state updates for drag or animation; use existing
  refs/CSS/frame batching. Pause unnecessary work when hidden or inactive.
- Load encounter assets and optional mode/admin code only as needed. Do not add
  runtime GIF decoding or image-to-ASCII conversion loops for existing GIF assets.
- Do not add a production dependency, broad cache, polling task, or background
  process without a concrete need and an explanation of its lifecycle.

## Recommended: React and Performance

Use installed React 19.2 APIs when they solve a real issue. `useEffectEvent`
can separate non-reactive Effect callbacks from reactive dependencies; it is not
a way to hide missing dependencies or an ordinary UI event handler. Consider
`startTransition`/`useDeferredValue` only for demonstrated non-urgent work, never
to delay dragging, typing, or direct control feedback.

React Compiler is not configured. Do not assume automatic memoization, and do
not add `useMemo`/`useCallback` everywhere. Use measured expensive work or an
existing identity-sensitive boundary to justify memoization.

Compare bundle output or scheduling/render measurements before claiming a speedup.
Keep evidence scoped: fewer callbacks are not a measured CPU percentage.

## Avoid

Do not add copied helpers, duplicated state, giant unrelated component duties,
fragile pixel offsets, conflicting responsive overrides, unmanaged timers,
manual DOM rebuilding, or speculative optimization. Reuse existing patterns;
if a working implementation's unusual behavior cannot be verified, preserve it.
