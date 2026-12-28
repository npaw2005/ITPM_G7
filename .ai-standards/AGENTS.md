# Cross-Agent Standards

These instructions apply to all human and AI contributors working in this repository.

## Delivery guardrails

- Never fabricate test results, build passes, Jira updates, or deployment outcomes. Report commands actually run and any unavailable check explicitly.
- Never push directly to `main`. Work in a Jira-linked feature branch and merge only through a pull request.
- Never commit secrets, credentials, tokens, private keys, or environment-specific `.env` values.
- Keep changes small, reviewable, and tied to one Jira issue.
- Preserve existing behavior unless the Jira story or acceptance criteria require a change.
- Do not alter assignment deliverable requirements outside the approved backlog.

## Working practice

- Read `README.md` before scaffolding. Follow the documented stack; if a decision is still marked undecided, ask rather than choosing a framework, database, or provider.
- The standard developer environment is WSL2 Debian opened with `code .`. Do not install Linux Chrome or enable mirrored networking.
- Verify Windows Chrome through Windows PowerShell or a read-only `chromeDevTools` `list_pages` call in the same Copilot session; do not rely on WSL-side `curl` to Windows loopback.
- Authenticate Atlassian MCP before Jira reads; do not call `getAccessibleAtlassianResources` while it is unauthenticated. Bound Jira searches with project/key/date criteria.
- `chromeDevTools` runs on Windows: inline browser tools work directly, while disk `filePath` arguments require Windows paths.
- Never commit `.mcp.json` or `.mcp-auth/`, or paste tokens or OAuth callback URLs/query strings.
- Read the repository structure and existing patterns before implementation.
- Use testable acceptance criteria and add focused tests for behavior changed or introduced.
- Use shift-left quality: developers add unit or component tests and peer-review PRs; QA verifies acceptance criteria, edge cases, exploratory behavior, and PR evidence.
- Update directly related documentation with product and AI behavior changes.
- Keep local `.ai-docs/` setup and Jira mapping material outside application source unless the team explicitly chooses otherwise.

## Definition of Done

- Acceptance criteria are satisfied and linked in the Jira issue.
- Automated checks covering the change pass in this environment or failures are reported precisely.
- No secrets or sensitive data are introduced.
- QA evidence and at least one QA/peer review are available for the PR.
- The relevant documentation is updated.
- The Jira issue is moved to Done only after review approval and merge evidence.
