# Plan

## Goal
Add short info about the user's newer work (a drone simulator and agentic, multi-agent AI systems) to the static portfolio (`index.html`).

## Approach
Static HTML/CSS/JS site with no build step. Reuse the existing markup patterns: `.project-card` in "Featured Projects", `.expertise-card` in "Expertise", and the About paragraph. Add no new CSS unless it's needed.

## Steps
1. `project-facts` (blocked, needs the user): record real facts for both projects in `.agents/context/new-projects.md`.
2. `project-cards` (bulk): add two `.project-card`s to Featured Projects using those facts.
3. `about-expertise` (bulk): add one sentence to About and an "AI Agents & Simulation" expertise card, and add the relevant tech to Tech Stack.
4. `readme-sync` (bulk): mention both projects in README.md.

## Risks
- The repo has no facts about either project. Agents must not invent stats, links or claims, so the user has to fill in step 1 first.
- Going from 4 to 6 cards changes the grid balance. Check the layout in a browser at desktop and mobile widths.
- Tasks 2 and 3 both edit `index.html` (different sections). Merge conflicts are possible if they run in parallel.
- Keep edits minimal and don't reformat existing HTML.
