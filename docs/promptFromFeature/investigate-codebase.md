# Step 2 — Trace current behavior

Start with `rg`/`rg --files` and read the responsible code before proposing a change.

For each affected behavior, trace:

- Entry routes, GET parameters, SSR loaders/server companions and browser components.
- Readers, writers, validation, authorization and server/browser trust boundaries.
- Domain contracts, SQL queries, migrations, constraints and provenance.
- Source adapters, worker scheduling, retries, matching and manual override ownership.
- Shared consumers, EN/FR dictionaries, theme tokens, SEO and error/empty states where affected.
- Existing unit, database integration and Playwright coverage, fixtures and CI checks.

Identify existing behavior that already satisfies a requirement. Extend the responsible layer or
installed tool before introducing a helper, dependency or alternative architecture. Record concrete
paths and symbols as repository facts; label proposed paths **NEW**, existing ones **EDIT**.

Done when every planned behavior has an owner, its relevant readers/writers and invariants are
understood, and the proposed change accounts for affected consumers. Keep the trace in clarification
or, for a small feature, in the plan. Do not copy entire source files into the proposal.
