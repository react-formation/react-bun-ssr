# Step 0 — Read project rules

1. Read root [AGENTS.md](../../AGENTS.md), then instructions applying to the paths being changed.
   Follow its RTK command convention. Load only relevant skills and their required setup.
2. Read the [documentation index](../README.md), current [progress](../../PROGRESS.md) and affected
   canonical specs. If a glossary or applicable ADR exists, read it; absence is not a blocker.
3. Inspect `package.json`, lockfile, test configuration and the responsible code before selecting tools.
   Repository configuration owns command names and versions.

TavernRadar uses Rbssr, strict TypeScript, Bun, PostgreSQL, CSS Modules, Biome and Playwright/axe.
Reuse the current architecture; a feature prompt is not permission to replace it.
Consult deployment instructions and the operations skill only for infrastructure work.

Done when the task's governing rules, responsible modules, relevant specs and verification entry points
are identified. Record material conflicts with their source; follow instruction precedence.
