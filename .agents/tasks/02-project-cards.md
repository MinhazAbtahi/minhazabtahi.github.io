---
id: project-cards
agent: bulk
status: blocked
depends_on: [project-facts]
files: [index.html]
---
## Goal
Add one project card for the drone simulator and one for the agentic system to the Featured Projects grid.

## Context
Facts are in `.agents/context/new-projects.md`. Copy the markup of an existing `.project-card` in `index.html` (for example Crapsee, around line 167): `.project-header` > `h3` + `.project-stats` with `.stat-badge`s, then `p.project-description`, then `.project-links` with `a.project-link` (`target="_blank"`).

## Acceptance
- [ ] Two new `.project-card` blocks inside `.projects-grid`, after the existing four, using only facts from the context file.
- [ ] Links use `target="_blank" rel="noopener"`. Omit `.project-links` if there are no links.
- [ ] `index.html` is well-formed (tags balanced) and has no other diffs.

## Out of scope
- style.css, script.js and other sections.
