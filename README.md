# Smart Car Service (`ITPM_G7`)

Smart Car Service is a web-based car service booking system built by the `ITPM_G7` Scrum team. Customers can manage their cars, get AI-powered maintenance recommendations, book available service slots, and receive status/reminder updates—while service administrators can view and manage appointments.

## Confirmed Tech Stack & Architecture

To keep the project simple, fast to scaffold with AI coding agents, and easy to finish within a 2×1-week sprint timeline, the team has locked in the following stack:

| Layer | Decision |
| --- | --- |
| **Language** | **TypeScript** (strict mode, end-to-end) |
| **Framework** | **Next.js (App Router)** — single repo for UI + API routes |
| **Styling** | **Tailwind CSS** |
| **Database** | **SQLite** (local file DB, e.g., `prisma/dev.db`) via **Prisma ORM** — zero external DB setup |
| **Auth** | **Simple email/password** with hashed passwords (`bcryptjs`) and signed HTTP-only session cookies (`jose` or `iron-session`); role-based check (`customer` vs. `admin`) |
| **AI Provider** | **Google Gemini API** (`@google/genai` or REST) reading `GEMINI_API_KEY` and optional `GEMINI_MODEL` (default `gemini-2.5-flash`) from untracked `.env`, with a **deterministic rule-based fallback** when the key is missing or the API fails |
| **Testing & Lint** | **Vitest** (unit & integration tests) + **ESLint** + `tsc --noEmit` |
| **Package Manager** | **npm** (standard, pre-installed in WSL2 Debian) |
| **Deployment Target** | **Local-only** (`npm run dev` / `npm run build && npm start`) for Sprint Reviews and demo |

> **Why this stack?** One repo, one `npm install`, zero Docker/cloud database setup, and clean TypeScript types shared across UI, API, AI recommendations, and tests.

## Environment Variables

Copy `.env.example` to `.env` (never commit `.env`):

```dotenv
# Google Gemini API (used by AI service recommendations — US-2 / US-5)
# Get the real key privately from the Scrum Master.
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash

# SQLite database path (local file)
DATABASE_URL="file:./dev.db"

# Session signing secret (generate a unique random value locally)
SESSION_SECRET=replace_with_a_locally_generated_random_secret
```

## Planned Commands (Once `SCRUM-17` Scaffolds the App)

Until `SCRUM-17` (`US-1`) merges the Next.js scaffold, there is no runnable app yet. Once scaffolded, the repository will use:

```bash
npm install          # install dependencies
npx prisma migrate dev # create/update local SQLite DB
npm run dev          # start local dev server
npm test             # run Vitest unit/integration tests
npm run lint         # run ESLint
npm run build        # production build + typecheck
```

## Product Scope

- **`US-1` (`SCRUM-8`)** — User registration, login, and car profile CRUD (with owner-only authorization and non-negative mileage validation).
- **`US-2` (`SCRUM-9`)** — Baseline AI service recommendation using mileage + **Google Gemini API** (with deterministic fallback and initial `docs/ai/` documentation).
- **`US-3` (`SCRUM-7`)** — Service slot availability, booking with double-booking protection, confirmation, and cancellation.
- **`US-6` (`SCRUM-13`)** — Admin dashboard: appointment list, status/date filters, customer/car detail view, and role-based access control.
- **`US-4` (`SCRUM-12`)** — Upcoming service reminders, booking status updates, opt-in/out preferences, duplicate prevention, and failure/retry state.
- **`US-5` (`SCRUM-10`)** — **Agile Pivot (Sprint 2):** evolve recommendations to incorporate driving patterns and recent car history based on Sprint 1 Review stakeholder feedback.
- **`US-7` (`SCRUM-11`)** — Integrated E2E quality hardening, regression testing, and release smoke report under `docs/qa/`.

## Developer Setup (WSL2 Debian + Windows Chrome MCP)

This repository uses **WSL2 Debian (NAT mode)** + **VS Code (Remote - WSL)** + **Windows `node.exe` direct ESM loaders** for MCP (`cwd: "/mnt/c"`). Do **not** enable WSL2 mirrored networking, do **not** use `npx-cli.js`, and do **not** install Linux Chrome inside WSL.

1. Follow **`docs/init/setup-prompt.md`** to verify WSL2 Debian, install Windows global MCP packages (`mcp-remote`, `chrome-devtools-mcp`), copy `.mcp.json.example` to your untracked `.mcp.json`, and authenticate Atlassian/Jira MCP.
2. Keep `.mcp.json`, `.mcp-auth/`, and `.env` untracked (ignored by `.gitignore`).
3. Keep `atlassian` and `chromeDevTools` **repo-scoped** only (avoid duplicate user-scoped MCP configs).
4. **Copilot CLI notes:** `.vscode/mcp.json` is ignored by Copilot CLI (keep `.mcp.json` at the repo root); use `/mcp list` and `/mcp reload` inside a session for live status.
5. **Non-interactive Windows interop:** always pass `< /dev/null` to `powershell.exe` / `cmd.exe` calls (and `-NonInteractive` to PowerShell).
6. **Chrome DevTools paths:** inline tools work directly; disk `filePath` arguments expect Windows paths.

### Why the MCP setup uses WSL interop

The repo-scoped MCP servers communicate with the WSL Copilot host over stdio, but run as native Windows `node.exe` processes. This keeps Chrome DevTools traffic to `127.0.0.1:9222` and Atlassian OAuth callbacks on Windows loopback without mirrored networking or a WSL TCP relay. The direct global-package ESM loaders avoid `npx-cli.js` wrapper processes and the orphaned Windows Node processes they can leave behind. MCP stdio framing was verified to end with LF and exit with code `0` when stdin closes.

Windows Node.js LTS and the global `mcp-remote` and `chrome-devtools-mcp` packages are one-time prerequisites; follow the setup guide before starting the workspace servers. From WSL, pass `< /dev/null` to non-interactive `powershell.exe`/`cmd.exe` calls (and `-NonInteractive` to PowerShell). Check user-scoped MCP config read-only before removing duplicates, and never delete unrelated entries. The setup guide documents the local Windows `mcp-remote` OAuth cache and Copilot CLI OAuth cache locations for deliberate auth resets.

Copilot CLI reads the root `.mcp.json` (`mcpServers`), not `.vscode/mcp.json`; `copilot mcp add` writes user config and does not provide the repo's `cwd` setting. `copilot mcp list` shows configuration; use `/mcp list` and `/mcp reload` in a running session for live server state. Project skills are discovered from `.github/skills/`, `.agents/skills/`, or `.claude/skills/`; personal Copilot skills are under `~/.copilot/skills/` and `~/.agents/skills/`.

## Project Links & Workflow

- **Jira Project:** [`SCRUM`](https://itpmgroup.atlassian.net/browse/SCRUM)
- **Teammate Setup Guide:** [`docs/init/setup-prompt.md`](docs/init/setup-prompt.md)
- **Daily Prompts (Stand-up / Dev / QA):** [`docs/init/daily-prompts.md`](docs/init/daily-prompts.md)
- **Standards:** `.ai-standards/AGENTS.md`, `.ai-standards/STYLEGUIDE.md`, `.ai-standards/GIT_AND_COMMIT_STANDARDS.md`, `.ai-standards/SCRUM_WORKFLOW.md`
- **PR Template:** `.github/pull_request_template.md`

### Key Team Rules
- Track every branch, commit, and PR with a Jira key (e.g., `feat(SCRUM-17): add car profile CRUD`).
- Author never approves or merges their own PR — paired QA approves before squash-merge.
- Post real commands and actual test outputs in every PR; never claim unrun checks passed.
- Move Jira issues through `To Do` → `In Progress` → `In Review` → `Done` as work happens.
- Never commit secrets, `.env`, `.mcp.json`, or `.mcp-auth/`.