---
id: short-slug     # stable unique id (letters first, e.g. login-form); depends_on uses it, renumbering keeps it
agent: bulk        # bulk (OpenCode free model) | code (Claude, fallback Antigravity) | research (Antigravity) | review (Codex)
status: todo       # todo | done | failed | blocked
files: []          # paths this task may touch
---
## Goal
One sentence.

## Context
Only what the agent can't find itself. Link `.agents/context/*.md` instead of pasting.

## Acceptance
- [ ] Concrete, checkable result (e.g. `npm test -- foo` passes)

## Out of scope
- Things not to touch.
