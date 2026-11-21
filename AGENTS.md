# AGENTS.md - shared context for every agent (Claude, Antigravity, Gemini, Codex, OpenCode, Cursor)

Keep this file SHORT: every tool loads it on every request. Link docs; don't paste them.

## Project
- Name: <fill in> - <one-line purpose>
- Stack: <language / framework / package manager>
- Build: `<cmd>`   Test: `<cmd>`   Lint: `<cmd>`
- Entry points: <paths>
- Never touch: `.env*`, secrets, generated files, <others>

## Multi-agent workspace (`.agents/`)
- `plan.md` - current plan. `tasks/NN-slug.md` - one task per file; frontmatter `agent:` says who runs it.
- `context/*.md` - condensed summaries (repo map, doc digests). Read these INSTEAD of raw sources.
- `reviews/*.md` - review output. `logs/` - run logs (ignore unless debugging).
- Task frontmatter may include `check:` (required passing command), `depends_on:`, `engine:`, `model:`, `timeout:` (seconds), and `retries:`.
- `agent all` runs independent tasks in separate Git worktrees (up to four at once); tasks with `depends_on:` (task ids, e.g. `[db-schema, api]`; file names also work) wait until every named prerequisite is `done`.
- Every task run creates a Git checkpoint and a report in `.agents/runs/`; use `agent revert <task>` to restore it.

## Rules for every agent
1. Read `.agents/context/` summaries before opening large files. Never scan whole dirs "just in case".
2. Minimal, targeted edits. Don't reformat or rewrite untouched code.
3. Verify before saying done: run the relevant build/test command and report its real result.

## Extra rules when running a task file (`.agents/tasks/*.md`)
1. Do only that task. Stay inside its `files:` list unless impossible.
2. Run its `check:` (or Acceptance) command and fix failures before finishing; tick boxes only if it really passed.
3. Finish with a report of at most 5 lines: changed paths, check result, open issues. No code dumps.
4. If blocked or the spec is ambiguous: stop and write the question under `## Blocked` in the task file.
