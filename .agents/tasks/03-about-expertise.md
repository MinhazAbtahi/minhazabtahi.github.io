---
id: about-expertise
agent: bulk
status: blocked
depends_on: [project-facts, project-cards]
files: [index.html]
---
## Goal
Mention the simulation and agentic AI work in the About, Expertise and Tech Stack sections.

## Context
Facts are in `.agents/context/new-projects.md`. The About paragraph is around line 53. Expertise cards use `.expertise-card` > `.card-icon` + `h3` + content (copy an existing card). Tech Stack groups start around line 213.

## Acceptance
- [ ] The About paragraph gains at most one sentence about drone simulation or agentic AI systems.
- [ ] One new `.expertise-card` (for example "🤖 AI Agents & Simulation") with the same structure as its siblings.
- [ ] Relevant tools added to an existing Tech Stack group (no new group unless there are 3 or more items).
- [ ] No invented claims. `index.html` is well-formed and has no other diffs.

## Out of scope
- Project cards (task project-cards), CSS and JS.
