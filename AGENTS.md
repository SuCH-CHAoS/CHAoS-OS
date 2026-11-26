# CHAoS OS: Repository Instructions

CHAoS OS is Mohamed Ashraf's personal website, presented as a Win98-inspired
desktop. It is not a generic website template. Preserve its identity and behavior.

## Read Before Working

Read all three project rule documents before editing. They are ordinary Markdown
references linked from this entry point, not an automatically loaded rule engine.

- [Architecture and state](.codex/rules/architecture.md)
- [Interface, accessibility, and performance](.codex/rules/interface-performance.md)
- [Security, verification, and repository workflow](.codex/rules/workflow-security.md)

Rules labeled **Mandatory** are project requirements. **Recommended** patterns
are guidance, not permission to change behavior or expand scope. An explicit
user-requested feature change may supersede its corresponding behavior rule;
preserve unrelated functionality and report conflicts instead of guessing.

## Non-Negotiable Boundaries

- Keep the existing palette, fonts, textures, borders, icons, retro chrome, and
  active effects. Responsive work adapts the layout, not the theme.
- Keep one global phone and its message bubble. Hide it only in Control Desk.
- Preserve window dragging, stored positions, independent minimize/close, taskbar
  restore, system tray, hidden interactions, and desktop/touch behavior.
- Do not change BootScreen, remove ASCII headers, remove Easter eggs, or broadly
  rewrite working components unless the requested task requires that change.
- Keep frontend entry phrases separate from server-side authorization. Never
  publish administrator credentials or weaken authentication to fix a failure.
- Never modify, delete, rename, stage, commit, or push `+`, whether it is a file
  or directory. Keep private scripts, environment files, and backups out of Git.
- Do not publish undisclosed personal Easter egg triggers or letter contents.
  Client-side obfuscation is not a security boundary.
- Do not seed D1, overwrite fallback content, or upload/publish data merely to
  test a feature. Live writes require the owner's explicit intent.

## Working Defaults

- Stack: React 19.2, Vite 7, JavaScript/JSX, CSS, Node tests, and Cloudflare
  Pages Functions with D1/R2. No TypeScript migration or framework upgrade by default.
- Use Applications, Arcade, and Shell for current UI and internal naming.
- Prefer the smallest effective fix. Inspect dependencies and dynamic references
  before extracting, replacing, or deleting code.
- Preserve existing work in a dirty tree. Do not reset, discard, or stage unrelated
  changes. Commit and push only when requested.

## Checks

Run `npm test`, `npm run lint`, and `npm run build` for submitted code changes.
Run `git diff --check` and review documentation links and staged paths before a
commit. Follow the browser and security checks in the workflow rules.

Report what changed, what actually passed, what could not be tested, and whether
anything was committed, pushed, or deployed. Never equate a build with browser QA.

## Code Review Rules

Prioritize behavioral regressions, authorization failures, content loss, resource
leaks, and broken pointer/touch access. Reference the affected file and line.
Treat phone loss, restarted typing animations, close-animation rebound, missed
taskbar restore, and auto-published fallback content as regressions, not redesign
opportunities. Do not recommend blanket memoization or speculative deletion.
