# CHAoS OS

My personal website, disguised as a late-90s operating system.

CHAoS OS is where I keep my applications, game projects, cybersecurity work, and a few things that do not belong in a normal website. You browse folders, open terminals, move windows around, and occasionally annoy a phone. The Win98-inspired desktop is the website, not a loading screen before it.

**[Open CHAoS OS](https://chaos-os.pages.dev/)**

## Contents

- [Inside the website](#inside-the-website)
- [Preview](#preview)
- [Built with](#built-with)
- [Local setup](#local-setup)
- [Configuration](#configuration)
- [Content and backups](#content-and-backups)
- [Project structure](#project-structure)
- [Checks and development](#checks-and-development)
- [Cloudflare deployment](#cloudflare-deployment)
- [Contributing](#contributing)
- [Ownership](#ownership)

## Inside the Website

| Area | What is there |
| --- | --- |
| Desktop | Draggable windows, minimize and restore, CRT opening/closing animations, a taskbar, system tray, and system status. |
| Applications | A category-based folder explorer with description, technologies, links, notes, and previews together in one project view. On phones, folders become tap-friendly rows. |
| Arcade | A cabinet-style browser for games and interactive projects, with an XR Lab and a working control deck. |
| Shell | A command-driven terminal for cybersecurity and networking projects. Project details open as desktop windows. |
| About Me / My Socials | Background information, the CV download, and contact links. |
| Control Desk | The owner's full-screen content editor, with category/project management, media uploads, and manual JSON backups. |

In Shell, type `CYBERSECURITY` or `NETWORKING`, then press Enter. Choose a project by number; `BACK` returns to the prompt and `HELP` lists the commands. There is no Run button.

On phones, one desktop app is shown at a time. The small window-stack button beside CHAoS OS opens the full list of windows, including minimized ones, and a **Show desktop** action. Switching apps keeps their place and typed output. The command area follows the visible screen when a mobile keyboard opens.

The phone has one message bubble, without a log button or history panel. Its receiver rattles on calls and clicks, while the idle hover keeps running independently. Messages snap into place and fold away without stacking. Desktop windows also have a maximize/restore control; double-clicking their title bar does the same. Both desktop and mobile boot keep the BIOS hardware text and ASCII header. Memory checks, device detection, and desktop services advance over roughly eight seconds before the desktop opens automatically; there is no entry button.

The phone reacts to what you do. Its messages have priorities so idle chatter does not interrupt an action. It stays available on smaller screens, while windows, navigation, and controls rearrange around the same retro design.

Boot uses stepped progress, discrete terminal-line updates, and a hard screen handoff rather than sliding text or a smooth fade. Startup timing and automatic entry stay the same.

Visible animations are always enabled, including when the browser requests reduced
motion. There is no FX toggle or dashboard motion setting. CRT window transitions,
phone movement, menu reveals, and Arcade activity keep their own timing. CSS animations
pause only when out of view, such as in background tabs or minimized windows; uploaded
GIFs retain their embedded animation. Old saved motion/hover/quick-boot settings are ignored.

### A Few Things to Discover

Try `EGGS` in Shell for the public command hints. Wakeup, Samurai, Pantheon, Runner, and Glitch each have their own interaction, rather than sharing one reskinned dialog.

There are also surprises around the taskbar, a silent pixel duck with questionable manners, and discoveries inside the Arcade cabinet. The classic Konami sequence works on Desktop and in Arcade. Touch users have an **A A B B** hint on the Arcade control deck.

Some effects remain until reload; other encounters have their own restore or reboot action. The apparent crashes, file deletion, and hungry-duck damage are simulated. They do not delete website files or change saved content.

Not every hidden detail is documented here.

## Preview

Captured from the current local production build using its bundled content. These are real interface screenshots, not mockups; live content may differ.

![CHAoS OS desktop with About Me and Applications Explorer windows, system status, taskbar, and phone](docs/screenshots/desktop.png)

<details>
<summary>Arcade on a small screen</summary>

<img src="docs/screenshots/mobile-arcade.png" width="390" alt="Mobile Arcade cabinet with compact control deck and the phone beside its message bubble">

</details>

## Built With

| Technology | Role |
| --- | --- |
| React 19.2 | Components, state, desktop windows, and interactions. |
| Vite 7 | Local development, lazy-loaded chunks, and production builds. |
| JavaScript / JSX and CSS | The interface, pixel graphics, responsive layout, and effects. |
| Cloudflare Pages and Pages Functions | Static hosting and same-origin content, session, and upload APIs. |
| Cloudflare D1 | Published website content. |
| Cloudflare R2 | Uploaded CVs, icons, images, and other supported media. |
| Node.js test runner / ESLint | Regression tests and source checks. |
| GitHub Actions | Test, lint, and build checks on pushes and pull requests. |

There is no client-side database SDK, terminal framework, or runtime ASCII-conversion dependency. The experience visuals use existing GIFs and lightweight browser/CSS effects.

## Local Setup

Use **Node.js 22.12 or newer**, npm, and Git. The exact dependency versions are recorded in `package-lock.json`.

```bash
git clone https://github.com/SuCH-CHAoS/CHAoS-OS.git
cd CHAoS-OS
npm ci
npm run dev
```

Open the address Vite prints. Frontend development works without a Cloudflare account or environment file, using `src/data/websiteContent.json`.

For optional local content editing, use [`.env.example`](.env.example) as the reference for your private `.env.local`. If the file already exists, keep its existing settings and add the missing variable rather than replacing it:

```dotenv
# In .env.local, choose your own separate local password:
CHAOS_ADMIN_PASSPHRASE="your-own-local-passphrase"
```

Restart `npm run dev` after changing the environment file. Never commit this file or give the passphrase a `VITE_` prefix.

Keep the local dev server on loopback. The configured entry phrase opens Control Desk, where **Local passphrase** signs in to the file editor; entering the server-only local passphrase directly in Shell also works. Repository imports and local uploads require that real local session. Sessions end after 30 minutes or a Vite restart. If a request asks you to sign in again, Control Desk keeps the pending draft in memory; a full page reload does not. **Save All writes the bundled JSON file on your computer**, not D1. Local uploads go to `public/content-assets/`, not R2. Hosted administrator credentials are never needed for local editing.

`npm run preview` serves the production frontend only. It is not a local Cloudflare backend or a production server.

## Configuration

### Local and Build Variables

| Name | Where | Purpose |
| --- | --- | --- |
| `VITE_CHAOS_ADMIN_UNLOCK_PHRASE` | Local `.env.local`; Cloudflare build variables | Opens Control Desk, locally or hosted. Embedded in the browser bundle, so it is not a secret or authorization check. |
| `CHAOS_ADMIN_PASSPHRASE` | Local `.env.local` only | Optional server-side passphrase for the loopback-only Vite file editor. Not used by the deployed Functions. |

Neither variable is needed just to browse or build the frontend. Do not reuse the hosted administrator password as an entry phrase or local development passphrase.

### Hosted Runtime Configuration

Configure these in Cloudflare, **not** in a `VITE_` variable, committed file, or frontend code:

| Name | Kind | Purpose |
| --- | --- | --- |
| `CHAOS_CONTENT_DB` | D1 binding | The database containing `website_content`. |
| `CHAOS_ASSETS` | R2 binding | The bucket used by every hosted media upload. |
| `CHAOS_ADMIN_EMAIL` | Encrypted runtime secret | The allowed administrator email. |
| `CHAOS_ADMIN_PASSWORD` | Encrypted runtime secret | The administrator password. |
| `CHAOS_ADMIN_SESSION_SECRET` | Encrypted runtime secret | Signs the short-lived admin session cookie. |
| `CHAOS_GITHUB_TOKEN` | Optional encrypted runtime secret | Read-only GitHub API access for project imports when the public API allowance is insufficient. Never use a `VITE_` prefix. |

The hosted login validates credentials on the server. Its session cookie is signed, `HttpOnly`, `Secure`, `SameSite=Strict`, and expires after 30 minutes. Closing Control Desk requests sign-out. The login does not prefill the administrator email.

The repository contains placeholders and binding names, not working administrator credentials. Never commit personal environment files, downloaded content backups, or private administration tools.

## Content and Backups

There are two separate kinds of updates:

- **Website code:** Commit and push source changes. Cloudflare's Git integration builds a new deployment.
- **Published content:** Edit in the hosted Control Desk and use **Save All**. The change goes to D1 without a GitHub push or frontend rebuild.

The public site starts from the bundled JSON and attempts to load valid published content from `GET /api/content`. The D1 record with ID `main` takes precedence when available. An empty database is valid and falls back to the bundled content; reading the website never seeds or publishes that fallback.

Control Desk offers structured editing for the main sections, category/project management, and raw JSON for advanced edits. Hosted uploads go to R2 and are served through `/content-assets/`. A file can be at most **12 MB**, and the server checks supported file types. Bundled fallback media lives under `public/`.

Use **Find a section** on desktop or the **Section** picker on mobile to navigate. The bottom save strip keeps **Save All**, **Download Backup**, **Reload Content**, and **Reset Section** within reach. Changed sections are marked; resetting a section or deleting a project asks for confirmation. Shell and Arcade text groups now have field editors as well as Raw JSON.

**Display & Startup** controls the desktop gradient or wallpaper, title-bar colors, retro font, system-status visibility, boot text, and idle phone messages. These optional values live in `desktop.preferences`; existing content and old backups keep the original defaults. They take effect only after **Save All**, with boot changes visible on the next visit. Animation and startup timing are not configurable. Save, reload, and backup actions stay in the bottom toolbar instead of being repeated on Home. Loading the editor does not migrate or publish anything. Encounter themes keep their own artwork and behavior; code-driven interactions still require source changes.

### Importing Projects From GitHub

In Applications, Shell, Networking, or Arcade, add or select a project and paste its **public repository root URL** into **Import From GitHub**. Choose **Import**, review the available fields and artwork, then **Apply Selected To Draft**. **Save All** is still the only action that publishes the project content to D1. Importing never changes its ID, category, or zone.

The importer reads repository metadata, README sections, languages, and supported dependency manifests. It does not run an AI service, execute repository code, or invent missing features. You can edit every imported field. **Refresh From Repository** leaves manually changed fields unchecked; only fields you select are replaced, and missing data never clears existing values.

To identify project artwork in the README, use `![CHAoS preview](docs/project-preview.webp)` with a file committed to that repository. GIF, animated WebP/APNG, PNG, JPEG, AVIF, and restricted animated SVG are supported. Without a marker, choose an image from the review list. Files are resolved at the imported commit, checked, and copied to R2 only when you apply that visual. Visitors load the saved asset, not GitHub. Uploading artwork does not publish the draft; unused uploads follow the same lifecycle as other Control Desk uploads.

Shell project windows show the supplied artwork without cropping in a compact top-right panel. Details type automatically within one scrollable document. Missing or failed artwork shows a plain terminal information panel, not a stock pixel animation. [Artwork and AI export guidelines](docs/project-previews.md) describe the supported SVG subset and README format.

Imports require the existing administrator session. Only public `github.com/owner/repository` URLs and image files inside that repository are supported; external README images, private repositories, HTML, and JavaScript are not imported. The optional `CHAOS_GITHUB_TOKEN` stays server-side and cannot make private repositories importable. Local Vite development uses its existing loopback bearer session; applied images are stored under `public/content-assets/`, and content still needs an explicit local save. The optional token can also be configured in local `.env.local`, never a frontend variable. No import polls GitHub in the background.

If your session expires during an edit, sign in again inside Control Desk. The pending draft stays in memory and is not replaced by live content; press **Save All** to retry. It is not stored across a full page refresh. Failed saves keep the draft and show the API error in the active editor, including on mobile. Reloading or closing a dirty desk asks before discarding edits. Wait for uploads to finish before saving; a successful upload still needs **Save All** to publish its URL.

**Download Backup** exports the current draft as JSON, including unsaved edits. Invalid raw JSON must be corrected before exporting. An upload or downloaded backup is not a substitute for saving the content record.

Hosted edits do not automatically rewrite local files or GitHub. There is no background local-sync task or automatic backup-retention service in this repository. Keep private backups outside Git; copying live content into the bundled fallback is a separate, deliberate maintenance step.

Owner-run content/media synchronization is separate from source-code deployment. A full comparison checks every JSON value and the SHA-256 of files under `public/`, `src/assets/`, and the authenticated R2 inventory. Object-key order and JSON formatting do not count as content changes; array order does. External URLs remain references, not copies of third-party websites. Source files, platform routing, credentials, private tools, backups, and the protected local reference directory are not synchronization targets.

Builds emit `content-media-manifest.json` with hashes and download locations for bundled media, plus small copies of imported source images under `/_content-media/`. It contains no content values or credentials. The signed-cookie-protected `/__chaos-admin/media` API inventories/downloads uploads and supports create-only restoration. An existing immutable upload is never overwritten in place. Removal requires authentication, its compared ETag, and an unused-file check against current D1 content. Sync writes can pass `If-Match` to `/__chaos-admin/content` to reject changes made since comparison. Ordinary Control Desk saves retain their existing contract.

The private Windows sync launcher and its implementation are intentionally ignored by Git. It runs only when opened, requires an explicit source and confirmation, and creates compressed JSON-plus-media backups before replacements. A GitHub update commits only content/media paths, leaving unrelated code edits alone, and waits for the Pages media inventory rather than assuming a successful push means the live files have updated. New helper code must be deployed once before full live synchronization is available. No administrator password or session cookie is saved in the tool, backups, or repository.

Manual backups under `.chaos-backups/` are local-only and excluded from Git. Vite also blocks web requests for that folder, private sync scripts, and the launcher. Keep backups outside `public/` and `src/assets/`; those directories contain website files intended for publication. Backups are not encrypted by these protections.

`CODEX Rules` is a private local reference, not a repository document. The name and its extension variants are ignored by Git, blocked by local serving and media sync, and refused as build imports. A copy placed in `public/` stops the build before publication; keep the original outside that directory.

Terminal protocol lists use the same supported entries in Shell and Control Desk. Retired entries in an older saved copy are omitted when loading the editor, including Raw JSON and backups. Reading never writes to D1; saving an intentional edit persists the cleaned draft.

## Project Structure

```text
AGENTS.md                 Codex entry point and mandatory project boundaries
.codex/rules/             Focused architecture, interface, and workflow guidance
src/
  core/                   AppShell, boot, Desktop, Window, phone, and mode routing
  components/             Shared presentation helpers
  data/                   Bundled content and in-memory content updates
  experiences/            Interactive encounters, desktop effects, and DuckRO
  modes/arcade/           Cabinet, project browser, discoveries, and Snake
  services/               Same-origin content, session, and upload requests
  shared/                 Browser input helpers and client/server content contract
  styles/                 Core and desktop-window styles
  windows/                Applications, Shell, About, Socials, and Control Desk
cloudflare/               Shared server-side session, database, and asset helpers
functions/                Pages Functions: public content, admin APIs, and assets
migrations/               D1 schema
public/                   Bundled icons, media, CV, effects, and Functions routing
tests/                    Node-based regression tests
docs/screenshots/         README interface captures
.github/workflows/        Repository checks
```

`AppShell` coordinates boot, mode selection, global encounters, and the single phone. `Desktop` owns normal windows and the full-screen Control Desk overlay. `ModeRouter` switches full-screen modes; Applications and Shell stay inside Desktop.

## Checks and Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite and the optional local file editor. |
| `npm test` | Run regression tests for editor updates, input sequences, DuckRO, and mocked Cloudflare APIs/auth/uploads. |
| `npm run lint` | Run ESLint, including React Hooks checks. |
| `npm run build` | Build the frontend into `dist/`. |
| `npm run preview` | Serve that frontend build locally. |

The [CI workflow](.github/workflows/ci.yml) runs installation, tests, lint, and build without administrator secrets or production bindings. It does not deploy or publish content.

Read [AGENTS.md](AGENTS.md) and its linked rules before changing the project. Keep changes small, preserve the Win98 identity, reuse existing window and phone behavior, and test both pointer and touch layouts. Do not add dependencies or rewrite working systems without a concrete reason.

Node tests mock D1/R2 and HTTP requests. They do not prove a live Cloudflare deployment or real-device rendering works. For interaction changes, also check window controls, taskbar restore, the phone, affected encounters, narrow screens, landscape, reduced motion, and browser errors.

## Cloudflare Deployment

The existing site uses Cloudflare Pages connected to this repository. A VPS is not required.

### 1. Create the Runtime Resources

1. Create a D1 database in the Pages project's Cloudflare account.
2. Run [`migrations/0001_create_website_content.sql`](migrations/0001_create_website_content.sql) in its SQL console. It creates the table without seeding content.
3. Create an R2 bucket for hosted uploads.
4. In the Pages project's **Settings > Bindings**, attach the database as `CHAOS_CONTENT_DB` and the bucket as `CHAOS_ASSETS`.
5. Add the three encrypted runtime secrets listed above. Use independent, strong values for the password and session-signing secret. Generate a session secret locally with:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Keep the output private and enter it only into Cloudflare's encrypted secret field. Do not use production resources for preview deployments; configure separate preview bindings and secrets.

### 2. Connect and Build

| Setting | Value |
| --- | --- |
| Repository | `SuCH-CHAoS/CHAoS-OS` |
| Production branch | `main` |
| Framework preset | Vite, if offered; otherwise specify the settings below |
| Build command | `npm run build` |
| Build output | `dist` |
| Root directory | Repository root; leave blank |
| Build environment | A supported Node.js version; `VITE_CHAOS_ADMIN_UNLOCK_PHRASE` if hosted editing is needed |

Keep the root `functions/` directory in the Git-connected deployment. The build output alone is not the backend. [`public/_routes.json`](public/_routes.json) limits Functions invocation to `/api/*`, `/__chaos-admin/*`, and `/content-assets/*`.

In the Pages project's Functions runtime settings, use **fail closed** so a Functions failure does not bypass the API. Redeploy after changing build variables or runtime configuration. There is no committed Wrangler resource configuration; bindings and secrets are managed in the Cloudflare dashboard.

### 3. Verify

1. Check the Pages deployment log and open the resulting URL.
2. Confirm Desktop, Applications, Shell, Arcade, and the phone load correctly.
3. Check `/api/content`. An empty database should return `{"content":null,"updatedAt":null}`, not create a record.
4. Sign in through the configured Control Desk entry and verify authenticated editing. Save or upload only when you intend to publish.
5. Download a backup after making content changes.

See Cloudflare's [React deployment guide](https://developers.cloudflare.com/pages/framework-guides/deploy-a-react-site/) and [Functions binding documentation](https://developers.cloudflare.com/pages/functions/bindings/) for the platform setup.

## Contributing

This is my personal website, not an open-source template. Suggestions and reproducible bug reports are welcome through [GitHub issues](https://github.com/SuCH-CHAoS/CHAoS-OS/issues). Discuss a proposed code contribution with me before starting; the repository license does not grant general permission to modify or redistribute the project.

Include the affected screen size, steps to reproduce, and expected behavior in a bug report. Never post credentials, private backups, or undisclosed personal Easter egg details.

## Ownership

Copyright (c) 2026 **Mohamed Ashraf**. All rights reserved.

The original code, writing, and original project assets are proprietary under [LICENSE](LICENSE). A public repository is not a grant to reuse, redistribute, or commercially exploit them. Third-party software, fonts, references, and media remain subject to their respective owners' terms.

For contact, use the website's **My Socials** window.
