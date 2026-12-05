# Security, Verification, and Repository Workflow

## Mandatory: Authorization and Content Safety

- The browser-visible terminal phrase only opens Control Desk. Hosted writes
  require server-side credentials and a valid signed, short-lived HttpOnly,
  Secure, SameSite=Strict cookie. Never authorize based on a client flag or phrase.
- `CHAOS_ADMIN_EMAIL`, `CHAOS_ADMIN_PASSWORD`, and `CHAOS_ADMIN_SESSION_SECRET`
  belong only in encrypted Cloudflare runtime secrets. Do not prefill the admin
  email, return credentials, or store session material in browser storage.
- Keep Control Desk full-screen, behind the Shell entry, and outside visible mode
  navigation. Closing it requests sign-out. Preserve structured editors and the
  guided home; raw JSON is an advanced path, not the default screen.
- Keep D1/R2 bindings server-side. Validate content shape and supported upload
  types/size at the server; keep the shared client/server contract synchronized.
  CVs, GIFs, icons, and previews use the same protected upload path.
- An absent D1 row is valid. Reads never create content. Only an intentional,
  authenticated Save All may upsert `website_content.main`. Tests must not
  publish fallback data or modify production content.
- Preserve same-origin API paths and error/status handling. Do not expose exception
  details, turn failed requests into reported success, or weaken auth to mask
  a configuration failure.
- Local Vite editing is loopback-only, optional, and uses
  `CHAOS_ADMIN_PASSPHRASE`. It writes local JSON, not D1, and is not a hosted
  authentication fallback. Do not bundle that credential.
- Download Backup is manual and includes the draft. Do not add scheduled local
  synchronization, backup deletion, or live writes as an incidental fix.

## Mandatory: Before and During Changes

1. Read relevant code, imports, dynamic references, tests, and configuration.
2. Inspect branch, remote, status, and existing diff. Record a baseline for broad
   tasks; do not attribute existing user changes to the current task.
3. Make the smallest coherent change. Preserve unconnected work and avoid whole-
   file rewrites unless required/requested.
4. Use pure helpers and boundary validation where useful. Handle asynchronous
   failures and stale results explicitly, without hiding errors or duplicating
   requests. Keep response contracts and intentional fallback behavior intact.
5. Update relevant tests and README/setup examples when behavior or configuration
   changes. Comments explain a non-obvious reason, not narrate assignments.

Do not insert raw HTML from content, use `dangerouslySetInnerHTML`, inject JSX
inside template strings, or return plain objects where a component must render JSX.
Do not introduce services, framework upgrades, terminal libraries, or a
TypeScript conversion as incidental cleanup.

## Mandatory: Verification

- Run `npm test`, `npm run lint`, `npm run build`, and `git diff --check` before
  submitting code. Do not disable rules/tests, weaken assertions, or discard
  failures to get a green result.
- Test affected contracts, including malformed/empty content, authorization
  failures, and resource cleanup when relevant. Use mocks for D1/R2; state
  clearly when no live integration was exercised.
- For UI changes, check pointer and genuine touch input where available, narrow
  portrait, landscape, tablet, and desktop. Check keyboard focus, overflow,
  scroll access, reduced motion, and console errors.
- Exercise drag/minimize/restore/close, unified project details, taskbar/tray,
  phone message priority, and the affected encounter from trigger to exit/restore. Check that
  entry typing/motion does not restart and closed windows do not rebound.
- Compare baseline styles/screenshots for styling cleanup. Unit tests and build
  success do not substitute for browser verification or physical-device testing.
- Keep temporary QA scripts, profiles, logs, and failure captures outside the
  repository. Intentional README captures belong in `docs/screenshots/`; refresh
  them only when the represented interface changes.

## Mandatory: Git and Documentation

- Never touch or publish `+` (file or directory), private transfer scripts,
  personal environment files, local backups, dependency folders, or build output.
  Keep ignore rules effective; never force-add a private path.
- The license remains proprietary to Mohamed Ashraf for original work. Do not
  replace it with an open-source license or claim ownership of third-party media.
- README commands match `package.json`; document local and hosted backend
  behavior separately. Use placeholders, not real credentials or private triggers.
- Canonical instructions live in `AGENTS.md` and these linked documents.
  `.codex-rules.md` is a compatibility pointer, not a second ruleset. Separate
  mandatory requirements from recommendations and remove contradictions.
- Before a requested publish: fetch, inspect divergence, stage explicit intended
  paths, review the staged diff and new assets, and scan for credentials.
  No `git add .`, force push, destructive reset, history rewrite, or silent
  overwrite. If the remote diverges, inspect and integrate safely or ask.
- Commit/push only when requested. Verify remote SHA after a push; do not claim
  success based only on a local commit. A pushed commit is not proof that the
  Cloudflare deployment completed.
- Report changes, checks, limitations, and commit/push/deployment status accurately.

## Official References

These explain supported mechanics, not additional mandates or permission to
upgrade the project:

- [OpenAI: AGENTS.md discovery](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- [React: avoiding unnecessary Effects](https://react.dev/learn/you-might-not-need-an-effect)
- [React: useEffectEvent](https://react.dev/reference/react/useEffectEvent)
- [Vite 7 guide](https://v7.vite.dev/guide/)
- [Cloudflare Pages Functions bindings](https://developers.cloudflare.com/pages/functions/bindings/)
