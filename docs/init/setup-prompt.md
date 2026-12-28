# Teammate Setup Prompt (`ITPM_G7`)

> Use this guide inside `ITPM_G7` (`docs/init/setup-prompt.md`) to set up WSL2 Debian, VS Code, Windows Chrome DevTools MCP, and Atlassian/Jira MCP without networking, OAuth, or orphan-process issues.

## Before pasting this prompt (quick manual bootstrap)

1. **Windows Chrome** — launch with the dedicated debug profile (never a personal profile, never `0.0.0.0`), and sign in to GitHub, Jira (`https://itpmgroup.atlassian.net`) & Slack:
   ```powershell
   & "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\chrome-debug-profile"
   ```
2. **Windows Node.js LTS** — required so WSL interop can run Windows `node.exe` directly:
   ```powershell
   winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
   ```
3. **VS Code (Windows) + Remote - WSL extension** — install `ms-vscode-remote.remote-wsl` before running `code .` from WSL.
4. **WSL2 Debian** — clone `https://github.com/npaw2005/ITPM_G7.git` inside WSL (not `/mnt/c/...`), run `cd ITPM_G7 && code .`, trust the workspace, and sign in to GitHub in VS Code (**Accounts** icon).
5. Open **GitHub Copilot Chat** in **Agent** mode inside the **WSL: Debian** window and paste the prompt block below.

---

```markdown
You are setting up my developer environment for the `ITPM_G7` repository (`https://github.com/npaw2005/ITPM_G7`) inside **WSL2 Debian + VS Code + GitHub Copilot**.

Read `README.md`, `.ai-standards/*.md`, `.mcp.json.example`, and `.vscode/extensions.json` first, then run through the steps below in order. **Stop and ask** before running `sudo`, deleting/editing any user-scoped MCP config containing unrelated servers, or skipping a failed check.

## Hard Rules (Do Not Violate)

- **Do NOT** edit `.wslconfig` or enable `networkingMode=mirrored`. Keep default WSL2 **NAT** mode.
- **Do NOT** install Linux Chrome inside WSL. Chrome runs on Windows bound to `127.0.0.1:9222` (`C:\chrome-debug-profile`).
- **Do NOT** use `npx-cli.js` or `cmd.exe` inside `.mcp.json`. Use direct global Windows `node.exe` ESM loaders.
- **Do NOT** run `npm.cmd` directly from WSL Bash (Bash parses `.cmd` batch files as shell scripts). Run Windows `npm` through `powershell.exe -NoProfile -NonInteractive` or `cmd.exe /c` with `< /dev/null`.
- **Do NOT** hang on non-interactive Windows interop: always pass `< /dev/null` to `powershell.exe` / `cmd.exe` (and `-NonInteractive` to PowerShell).
- **Do NOT** call `getAccessibleAtlassianResources` while Atlassian MCP is unauthenticated (it hangs indefinitely).
- **Do NOT** commit `.mcp.json`, `.mcp-auth/`, tokens, or OAuth callback URLs/query strings. Never paste secrets into chat.
- **Do NOT** hardcode `--profile-directory=Default` in `.mcp.json` (teammates may have an empty `Default` profile and use `Profile 1`, etc.; always resolve `profile.last_used` dynamically from `C:\chrome-debug-profile\Local State`).

## Step 1 — Verify WSL2 Debian & Install Missing Linux Tools

1. Confirm this window is connected to **WSL2 Debian** (`cat /etc/os-release` and `git rev-parse --show-toplevel`).
2. Check which of these are missing: `ca-certificates`, `curl`, `git`, `gh`, `nodejs`, `npm`.
   - Explain the `apt` command and ask for `sudo` approval before installing missing packages.
   - If `gh` is unavailable in Debian `testing` (`Unable to locate package gh`), do **not** mix `unstable`/`sid`. Instead add GitHub's official APT keyring and repo (`/etc/apt/keyrings/githubcli-archive-keyring.gpg` and `/etc/apt/sources.list.d/github-cli.list` pointing to `https://cli.github.com/packages stable main`), run `sudo apt update`, and install `gh`.
3. Verify `git --version`, `gh --version`, `node --version`, `npm --version`, and `npx --version`.
4. Check `gh auth status`. If not authenticated, tell me to run:
   `gh auth login --hostname github.com --git-protocol https --web`
   and do not claim GitHub CLI is ready yet.

## Step 2 — Install Missing VS Code Extensions

Inspect `.vscode/extensions.json` and install any missing recommended extensions using `code --install-extension` from the WSL integrated terminal. Verify which are installed.

## Step 3 — Verify Windows Node.js, Clear Stale Auth, Clean Orphans & Install Global MCP Packages

1. Confirm Windows Node.js exists at `"/mnt/c/Program Files/nodejs/node.exe"` and print its version with `< /dev/null`. (`chrome-devtools-mcp` requires Node `^20.19.0 || ^22.12.0 || >=23`.)
2. Verify Windows Chrome is responding on **Windows loopback** (NOT via `curl` from inside WSL, which fails in default NAT mode):
   ```bash
   powershell.exe -NoProfile -NonInteractive -Command "Invoke-RestMethod -Uri 'http://127.0.0.1:9222/json/version' -TimeoutSec 3 | Select-Object Browser" < /dev/null
   ```
   If this fails, stop and ask me to launch Windows Chrome with:
   `& "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\chrome-debug-profile"`
3. Stop any orphaned Windows `node.exe` processes holding MCP ports or stale sessions, **and clear stale OAuth caches** on both WSL (`~/.mcp-auth`) and Windows (`%USERPROFILE%\.mcp-auth`) so cached/expired tokens do not trigger `Authorization failed: User did not authorize the request`:
   ```bash
   rm -rf ~/.mcp-auth && powershell.exe -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" | Where-Object { \$_.CommandLine -match 'mcp-remote|chrome-devtools' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force }; Remove-Item -Path \"\$env:USERPROFILE\.mcp-auth\" -Recurse -Force -ErrorAction SilentlyContinue" < /dev/null
   ```
4. Check whether `mcp-remote` and `chrome-devtools-mcp` are installed globally on Windows. If missing, install them via Windows PowerShell (NOT direct `npm.cmd` in Bash):
   ```bash
   powershell.exe -NoProfile -NonInteractive -Command "npm install -g mcp-remote chrome-devtools-mcp" < /dev/null
   ```
   Verify both entrypoints exist under `%APPDATA%\npm\node_modules\`:
   - `mcp-remote\dist\proxy.js`
   - `chrome-devtools-mcp\out\Default\gen\src\bin\chrome-devtools-mcp.js`

## Step 4 — Remove Duplicate User-Scoped MCP Entries

Check (read-only first) for duplicate `atlassian`, `chrome-devtools`, or `chromeDevTools` entries in:
- WSL: `~/.copilot/mcp-config.json` and `~/.config/Code/User/mcp.json`
- Windows: `/mnt/c/Users/*/.copilot/mcp-config.json` and `/mnt/c/Users/*/AppData/Roaming/Code/User/mcp.json`

Show me anything you find. Ask before removing any entry, and never remove unrelated MCP servers. Keeping `atlassian` and `chromeDevTools` **repo-scoped only** prevents duplicate sessions and double OAuth prompts.

## Step 5 — Set Up Local Untracked `.mcp.json`

1. Confirm `.mcp.json` is ignored by Git: `git check-ignore -v .mcp.json`.
2. If `.mcp.json` does not exist yet, copy `.mcp.json.example` to `.mcp.json`.
3. Validate JSON syntax of `.mcp.json`.
4. Confirm `.mcp.json`:
   - Lives at the repo root (NOT `.vscode/mcp.json`, which Copilot CLI ignores).
   - Uses `cwd: "/mnt/c"` (avoids `cmd.exe` UNC warnings and speeds up startup).
   - Launches `/mnt/c/Program Files/nodejs/node.exe` directly with the `process.env.APPDATA` + `pathToFileURL()` + `process.argv.splice(1,0,f)` + `--` loader (no hardcoded username, no `npx-cli.js`).
   - Includes the `child_process.spawn` hook on `atlassian` that routes OAuth URLs directly into `C:\Program Files\Google\Chrome\Application\chrome.exe` (`--user-data-dir=C:\chrome-debug-profile`) using `profile.last_used` from `Local State` (no hardcoded `--profile-directory=Default`).
   - Does **not** appear as untracked/staged in `git status`.

## Step 6 — Human-Only Auth & Live MCP Verification

1. Guide me through these manual actions if needed:
   - Ensure Windows Chrome (`--remote-debugging-port=9222 --user-data-dir="C:\chrome-debug-profile"`) is already running and signed into `https://itpmgroup.atlassian.net` in the active profile (`Default`, `Profile 1`, etc.).
   - If a broken VS Code HTTP Jira sign-in was attempted earlier, run **Authentication: Remove Dynamic Authentication Providers** from the Command Palette.
   - Reload the VS Code window if `.mcp.json` was just created/updated.
   - Open **MCP: List Servers**, start `chromeDevTools` and `atlassian`, and complete Atlassian OAuth in the new tab that opens inside my running `C:\chrome-debug-profile` Chrome window (select `https://itpmgroup.atlassian.net`).
   - Never ask me to paste an OAuth callback URL or query string.
2. Once I confirm `chromeDevTools` and `atlassian` are started/authenticated:
   - Make a read-only `chromeDevTools` tool call (`list_pages`) **in this same Copilot session** to verify open Chrome tabs.
   - Make a read-only Jira search using **bounded JQL** (e.g., `project = SCRUM AND updated >= -30d` — unbounded JQL is rejected by Atlassian MCP).
3. Remember: because `chrome-devtools-mcp` runs on Windows, inline tools (navigate, click, fill, snapshot, evaluate, console/network, inline screenshots) work directly, while disk `filePath` arguments expect **Windows paths** (restricted to OS temp dir by default).
4. Note for Copilot CLI users: `copilot mcp list` shows config only — use `/mcp list` and `/mcp reload` inside a session for live status. Personal skills live in `~/.copilot/skills/` and `~/.agents/skills/` (`~/.claude/skills/` is not read).
5. Report a concise summary separating verified checks from any remaining manual actions. Do not claim any MCP works until the tool call in **this** session succeeds.
```