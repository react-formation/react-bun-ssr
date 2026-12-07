# Execute an authorized feature plan

Read context, plan, applicable clarification/ADRs and the actual authorization before changing code.
Recheck the current revision and responsible modules: a proposal may have gone stale.
Create `done.md` from [the journal template](templates/done.md) when implementation begins.

## Difficulty and dependency waves

| Difficulty | Meaning                                                            |
| ---------- | ------------------------------------------------------------------ |
| 1          | Mechanical copy/configuration change with clear existing ownership |
| 2          | Small change following an established pattern                      |
| 3          | Feature spanning a few modules with meaningful tests               |
| 4          | New integration/pattern or complex failure/concurrency behavior    |
| 5          | Cross-system, security/privacy-sensitive or hard-to-reverse change |

Execute prerequisite steps before dependents. Group A proceeds; group B uses only the explicitly
recorded reversible default; group C waits for its required resolution. Keep independent work moving.
Use waves for ordering and ownership, with [delegation](subagents.md) only when authorized.

Reuse existing behavior and extend its owner. Validate at trust boundaries, preserve manual overrides
and provenance, and keep source permissions and browser/server separation intact. Do not bypass
tests or data safety to simplify a change. Isolate a suspected framework issue with a minimal
reproduction in [framework findings](../framework-findings.md); publishing Rbssr needs separate approval.

## Verification

Select the smallest proof that catches the material failure:

- Domain/query/money/validation behavior: focused Bun unit tests.
- SQL constraints, transactions, ingestion idempotence, overrides and matching: PostgreSQL integration tests.
- Critical cross-boundary browser journeys, SSR/no-JS, EN/FR and accessibility: Playwright/axe where applicable.
- Documentation-only edits: links, anchors, template completeness and consistency; no new application tests.

Use scripts in `package.json` and the existing CI workflow. Preserve required health, SSR and
deployment smoke checks. Add E2E coverage when it protects a vital outcome lower levels cannot prove;
state that outcome and boundary in the plan. Do not add tests that merely repeat a trivial implementation.
Run affected checks, then required combined checks. Repeat broader checks only after changes/failures
justify it. Record commands actually run, their results and missing prerequisites.

Use a dedicated disposable `TEST_DATABASE_URL` ending `_test`; E2E resets it. Never run these tests
against an application or production database. Protect migration compatibility and rollback as specified
in [deployment](../deployment.md).

## Browser verification

For browser-observable changes, inspect the affected outcome in a real browser or the relevant
Playwright journey. Check relevant locales, themes, mobile/desktop, keyboard, network/error behavior
and hydration/SSR. Existing approved designs or repository tokens provide the visual reference.
Changing labels updates `app/domain/i18n.ts`; inspect actual EN/FR parity rather than inventing an
extract/compile pipeline.

Associate final browser proof with each applicable AC. Group overlapping checks rather than creating
redundant journeys for every small step. Mark backend/config/docs-only steps **not applicable** with a
reason. If the browser or environment is unavailable, state the missing proof and do not claim a pass.
Distinguish lab accessibility/performance observations from certification or field p75 measurements.

## Review, failures and deviations

Use [code review guidance](code-review.md) for step changes and the final combined diff. Fix confirmed
material defects, rerun affected checks and record the result. If failures recur, investigate the cause
and environment instead of blindly rerunning; ask only for a dependency the agent cannot resolve.

Keep the agreed scope as the baseline. Log material deviations, reasoning and whether existing permission
covers them; obtain any genuinely required decision before dependent work. Amend the plan with a dated
change reference rather than silently rewriting agreement. Record observed exchanges in conversation,
implementation/results in `done.md`, and update canonical specs plus `PROGRESS.md` to reflect reality.

Done means all in-scope ACs have evidence, applicable checks and reviews are complete, material findings
are resolved and remaining gates are reported. Do not label a partially blocked feature complete.
