<!-- agent-toolkit:begin (refreshed by `agent update`; put your own notes outside this block) -->
@AGENTS.md

## Claude's role: orchestrator + hard problems
Claude Pro usage is the scarcest resource. Spend it on planning, architecture, tricky bugs and
integration. Delegate the rest with the `agent` command (shell):

| Need | Command | Runs on |
|---|---|---|
| Read/summarize big code, docs, logs; web research | `agent research "<question>" --out <name>` | Antigravity (`agy`) |
| Boilerplate, tests, docs, renames, simple refactors | `agent bulk "<spec>"` / `agent run .agents/tasks/NN-x.md` | OpenCode free model |
| Independent review of the diff | `agent review` | Codex |

If Claude hits its usage limit, `agent code` falls back to Antigravity and then OpenCode automatically.

If this session lists `mcp__agent__*` tools, prefer them over shell calls: `research`, `plan`,
`bulk`, `review` and `status` do the same work and return the result directly. Ask the user to
connect the `agent` MCP server (toolkit docs: `docs/USAGE.md`) if the tools are missing.

When planning: write `.agents/plan.md` and one task file per step from `.agents/tasks/_TEMPLATE.md`.
Use `agent: bulk` unless a step genuinely needs deep reasoning (`agent: code`).
Never pull large outputs into the conversation; delegate a summary to `.agents/context/` and read that.
<!-- agent-toolkit:end -->
