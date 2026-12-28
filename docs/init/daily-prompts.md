# Daily Agent Prompts — Standup, Dev & QA (`ITPM_G7`)

Copy and paste the matching prompt at the start of your day into **GitHub Copilot** (VS Code Agent mode inside the WSL2 workspace with `atlassian` and `chromeDevTools` MCPs active).

> **Roadmap source of truth:** `https://gist.github.com/npaw2005/96da8ea17271a4f8add7e8c8e29e6a29`

---

## 1. Universal Daily Standup Prompt (Slack `#daily-standup`)

Run this **first every day** (PO, Dev, and QA).

```markdown
Prepare and post my async daily standup message in Slack **`#daily-standup`** inside the thread under today's **9:00 AM reminder** message.

### Strict personal-scope rule
- Gather **ONLY MY OWN work** — filter by my authenticated GitHub username/author (`gh api user` / `git config user.name` & `user.email`) and my authenticated Jira account.
- **Do NOT** include commits, PRs, reviews, or Jira subtasks done by other teammates (even if they are in the same repo/sprint).

### Steps
1. Determine my identity:
   - GitHub display name & login (`gh api user --jq '.name // .login'`).
   - My role prefix: `SM.`, `PO.`, `Dev.`, or `QA.` (ask me once if unclear from my assigned Jira subtasks/labels).
2. Gather **my** activity from the last 24 hours (or since my last working day) and **my** target for today:
   - **GitHub:** check only PRs/commits authored or reviewed by me.
   - **Jira (`SCRUM`):** use bounded JQL (e.g., `project = SCRUM AND assignee = currentUser() AND updated >= -7d ORDER BY updated DESC`). Do not call `getAccessibleAtlassianResources` if Atlassian MCP is unauthenticated.
   - **Roadmap gist:** read `https://gist.github.com/npaw2005/96da8ea17271a4f8add7e8c8e29e6a29` to confirm what Jira key I should target today.
3. Draft the message in this **exact format**:
   ```text
   Role and Name: (Dev. / QA. ) <Name as in GitHub>
   Yesterday: <Jira key + what moved (or "No updates / Day 1 kickoff")>
   Today: <Jira key + target PR / review / status>
   Blockers: <anything waiting on PO, QA, or review (or "None")>
   ```
4. Show me the draft message **before posting** and ask for a quick `yes` to send.
5. Once I confirm, post it in Slack **`#daily-standup`** as a **thread reply under today's 9:00 AM reminder** (via Slack/browser tool if signed in). If Slack isn't accessible or no 9:00 AM reminder thread exists yet, stop and give me the exact copy-pasteable message instead of posting in the wrong place.
```

---

## 2. Developer Daily Prompt (`[Dev]`)

Paste this at the start of the day when picking up a `[Dev]` subtask.

```markdown
You are helping me complete today's **`[Dev]`** subtask in `ITPM_G7` (`https://github.com/npaw2005/ITPM_G7`).

### Steps
1. **Read context first:**
   - Read the sprint roadmap gist: `https://gist.github.com/npaw2005/96da8ea17271a4f8add7e8c8e29e6a29`
   - Read `README.md` and `.ai-standards/*` (`AGENTS.md`, `STYLEGUIDE.md`, `GIT_AND_COMMIT_STANDARDS.md`, `SCRUM_WORKFLOW.md`).
   - Query `SCRUM` using **bounded JQL** (e.g., `project = SCRUM AND issuetype = Subtask ORDER BY key ASC`). Never call `getAccessibleAtlassianResources` while unauthenticated.
2. **Identify & self-assign today's task:**
   - Based on today's sprint day in the roadmap gist and my open work, identify the `[Dev]` subtask due today.
   - Show me the key, parent story, and summary — if there is any ambiguity, ask before assigning.
   - Self-assign that Jira subtask to me and transition it to **`In Progress`**.
   - Read the **parent story** and the **subtask description** thoroughly (Acceptance Criteria on top, Implementation Instructions, Safety Constraints, and Definition of Done).
3. **Create a clean Jira-keyed branch (avoid merge conflicts):**
   - Sync `main` (`git checkout main && git pull --ff-only`) and create a branch:
     `feat/<KEY>-<short-slug>` (or `fix/<KEY>-<short-slug>` / `chore/<KEY>-<short-slug>`).
   - Check open PRs first (`gh pr list`) to see which files other devs are currently touching. Keep edits strictly inside your subtask's owned files/modules; if shared files (`package.json`, lockfile, `src/types/`) need changes, coordinate a tiny prerequisite PR first or rebase carefully.
   - Before pushing or opening your PR, run `git fetch origin && git rebase origin/main` and re-run affected tests if `main` moved.
   - If `README.md` still marks the TypeScript framework/DB/AI provider undecided before scaffolding, **stop and ask me** — do not invent a stack.
4. **Implement with granular, reversible commits in ONE PR:**
   - Break the implementation into clean, logical steps and create **one Conventional Commit per feature/slice** on the same branch (e.g., `feat(<KEY>): add data model and validation`, `feat(<KEY>): add API endpoint`, `feat(<KEY>): add UI form and states`, `test(<KEY>): add unit and edge-case tests`, `docs(<KEY>): update feature docs`).
   - Every commit should be focused, readable, and independently **reversible**.
   - Keep code simple, typed, and strictly scoped to `<KEY>`. Do not touch unrelated files.
   - Never commit `.mcp.json`, `.env`, API keys, tokens, or `.mcp-auth/`.
5. **Test locally:**
   - Run the repository's real typecheck, lint, unit/integration tests, and build commands inside WSL2.
   - Record only commands you **actually ran** and their observed results — never fabricate outputs.
6. **Push & open ONE pull request:**
   - Push the branch (`git push -u origin <branch>`).
   - Open **one PR** against `main` using `.github/pull_request_template.md`, with `<KEY>` in the PR title (e.g., `feat(<KEY>): <summary>`).
   - Include: Acceptance Criteria mapping, list of logical commits, actual test evidence, and a note for the paired QA reviewer.
   - **Do NOT** approve or merge your own PR, and **do NOT** delete branches.
7. **Update Jira & report back:**
   - Move `<KEY>` to **`In Review`** and post the PR URL on the issue.
   - Give me a concise summary of commits made, tests run, PR URL, and anything still open.
```

---

## 3. QA Daily Prompt (`[QA]`)

Paste this at the start of the day when picking up a `[QA]` subtask / PR review.

```markdown
You are helping me complete today's **`[QA]`** subtask and independent PR review in `ITPM_G7` (`https://github.com/npaw2005/ITPM_G7`).

### Steps
1. **Read context first:**
   - Read the sprint roadmap gist: `https://gist.github.com/npaw2005/96da8ea17271a4f8add7e8c8e29e6a29`
   - Read `README.md` and `.ai-standards/*` (`AGENTS.md`, `STYLEGUIDE.md`, `GIT_AND_COMMIT_STANDARDS.md`, `SCRUM_WORKFLOW.md`).
   - Query `SCRUM` using **bounded JQL** (e.g., `project = SCRUM AND issuetype = Subtask ORDER BY key ASC`). Never call `getAccessibleAtlassianResources` while unauthenticated.
2. **Identify & self-assign today's QA task:**
   - Based on the roadmap gist and open PRs, identify the `[QA]` subtask due today and its paired `[Dev]` PR.
   - Confirm I am **NOT** the PR author (the reviewer must be independent).
   - Self-assign the `[QA]` subtask to me and move it to **`In Progress`**.
   - Read the **parent story**, paired `[Dev]` subtask, and `[QA]` subtask acceptance criteria & verification procedure thoroughly.
3. **Pull the PR locally & run checks:**
   - Fetch and check out the PR branch locally (`gh pr checkout <PR_NUMBER>` or `git fetch` + checkout).
   - Inspect the full diff against `main` (`git diff main...HEAD`) — check for unrelated edits, missing error handling, secrets, `.mcp.json` accidentally committed, inaccurate Jira keys, and unsupported "tests passed" claims.
   - Run the actual local typecheck, lint, test suite, and build commands inside WSL2.
   - If UI/runtime behavior applies and `chromeDevTools` MCP is available, verify key flows in the browser (note: inline tools work directly; disk `filePath` arguments expect Windows paths).
   - Clearly distinguish checks **actually executed** from static review and anything left unverified. Never fabricate passing results.
4. **Generate the QA test matrix (as a PR review comment — do NOT commit to `main`):**
   - Prepare a concise QA evidence matrix table covering: `Case ID | Linked Criterion | Input / Precondition | Action / Check | Expected Result | Actual Result / Status | Notes`.
   - Cover happy paths, invalid/missing inputs, boundary values, empty states, authorization/ownership, conflicts/retries, and fallbacks as specified by the parent story.
   - **Do NOT** require a `docs/qa/...-qa-matrix.md` file to exist on `main` or reject a Dev PR for missing one.
   - **Do NOT** rewrite the developer's implementation files or push files directly to `main`.
5. **Submit PR review (Approve or Request Changes) with the QA test matrix:**
   - Post the formatted QA test matrix directly inside your **PR review comment**.
   - Strictly evaluate against the **parent story's Acceptance Criteria and Definition of Done**:
     - If any gap, defect, failing check, or missing AC exists → submit **Request Changes** with actionable file/line references.
     - If all checks pass and every AC is met → submit **Approve** with the verification summary and QA evidence matrix.
   - **Do NOT** delete any branch. **Do NOT** merge unless I explicitly instruct you to squash-merge after approval.
6. **Update Jira & report back:**
   - Update `<QA_KEY>` with the review outcome and PR link (`In Review` / `Done` only if approved and verified; keep open if changes requested).
   - Summarize: PR reviewed, checks actually executed, findings (file/line), review decision, and next step.
```

---

## 4. Product Owner Daily Prompt (`PO`)

Paste this when acting as **Product Owner** (the PO normally does not write app code — they unblock devs/QA, keep the backlog crisp, and accept completed stories).

```markdown
You are helping me with today's **Product Owner (`PO`)** responsibilities for `ITPM_G7` (`SCRUM` Jira project).

### Steps
1. Read the roadmap gist (`https://gist.github.com/npaw2005/96da8ea17271a4f8add7e8c8e29e6a29`) and query `SCRUM` using **bounded JQL** (e.g., `project = SCRUM AND updated >= -7d ORDER BY updated DESC`). Never call `getAccessibleAtlassianResources` while unauthenticated.
2. Check open PRs (`gh pr list`) and recent Jira comments for **open questions, scope ambiguities, or blockers** waiting on the PO. Draft clear, concise product decisions for my approval before posting.
3. Check any stories where both `[Dev]` and `[QA]` subtasks are verified/`Done`, and summarize whether they meet **Acceptance Criteria** for my sign-off.
4. Check the next upcoming sprint's backlog items for missing acceptance criteria, unclear edge cases, or unestimated stories (e.g., refining Sprint 1 Review stakeholder feedback into `SCRUM-10` / `US-5`).
5. **Do NOT** edit application code, approve/merge code PRs, or change sprint scope without my explicit approval. Report a short action checklist for me today (decisions needed, stories ready to accept, backlog items to refine).
```

---

## 5. Scrum Master Daily Prompt (`SM`)

Paste this once a day as **Scrum Master** to spot stuck PRs, nudge the right teammate, keep Jira/ceremony notes updated, and stay on track for the Day 13–14 release buffer.

```markdown
You are helping me with today's **Scrum Master (`SM`)** check-in for `ITPM_G7` (`SCRUM` Jira project).

### Steps
1. Read the sprint roadmap gist (`https://gist.github.com/npaw2005/96da8ea17271a4f8add7e8c8e29e6a29`) and identify what day we are on and which items should move or finish today.
2. Query `SCRUM` using **bounded JQL** (e.g., `project = SCRUM AND sprint in openSprints() ORDER BY key ASC`) and check open PRs (`gh pr list`). Never call `getAccessibleAtlassianResources` while unauthenticated.
3. Give me a quick, scannable **SM status snapshot**:
   - **Behind schedule / stuck:** any subtask past its target day or sitting in `In Review` with no review yet.
   - **Ready-to-send nudges:** short friendly ping messages I can send (e.g., asking a QA to review an open PR, asking a Dev to push/rebase, or flagging a scope question for the PO).
   - **Process blockers:** stale PRs, merge conflicts, missing Jira links, or accidental files like `.mcp.json`.
   - **Ceremony updates:** what to record today for `SCRUM-28` / `SCRUM-29` (daily stand-up notes, Sprint Goal progress, Sprint Review feedback) and Sprint Retro tasks (`SCRUM-27` / `SCRUM-30`).
4. **Do NOT** edit application code, approve/merge teammates' PRs, or post Slack/Jira messages without my approval. Keep the report short so I can act on it in 2 minutes.
```

---

## Quick Reminders

- Keep `atlassian` and `chromeDevTools` MCPs configured only in your local gitignored `.mcp.json` (never committed).
- Never paste OAuth callback URLs, tokens, or secrets into chat, PRs, Jira, or Slack.
- One issue → one branch → multiple small reversible commits → one PR → independent QA review (with test matrix posted as a PR comment) → squash-merge.