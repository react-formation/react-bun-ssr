# RBSSR-json-ld-head — Implementation journal

Date: 2026-12-10. Baseline: `1e97fdb`, branch main; initially clean. Executor/reviewer: main session. Authorization: current user request, recorded in [conversation](conversation.md). Implements [plan](plan.md).

## Completed steps

| Step | Wave / difficulty | Result |
| --- | --- | --- |
| 1 — Regression | 1 / 2 | Added JSON-LD coverage for normal text and existing raw HTML scripts through both document renderers, including nested fragments/titles and escaped script-closing input. |
| 2 — Framework fix | 2 / 2 | normalizeTitleChildren recursively normalizes the original children directly instead of wrapping scalar text via Children.map. Array handling and intentional title stringification are retained. |
| 3 — Documentation and review | 3 / 2 | Added safe JSON-LD example to the canonical head guide; regenerated docs manifest, search index and sitemap with repository scripts; reviewed complete diff. |

## Proof and failures

Commands below use the repository-required `rtk` prefix; environment Bun 1.4.5 / React 19.

- `rtk bun test tests/framework/unit/document-head.test.ts` before the fix: **fail**, 10 pass / 1 fail. Original scalar-to-array conversion produced an empty JSON-LD script, failing JSON.parse with Unexpected EOF; raw HTML workaround passed.
- Same focused command after the fix: **pass**, 11 tests / 71 assertions. Both renderer outputs contain exactly one valid JSON-LD script, preserve values, contain no unescaped less-than inside the script, and emit no console.error warnings. Nested title and existing raw HTML script contracts pass.
- `rtk bun test`: **pass**, 231 pass / 1 skip / 0 fail, 1055 assertions across 59 files. The explicitly opt-in package consumer smoke test was skipped.
- `rtk bun run docs:check` initially reported a stale manifest after the authored guide changed. Ran `rtk bun run scripts/build-docs-manifest.ts` and `rtk bun run scripts/build-search-index.ts`; repeated docs check: **pass**.
- `rtk bun run docs:build`: **pass**. Includes generated artifacts; sitemap regeneration also refreshed previously stale Git-backed lastmod timestamps. No sitemap generator change.
- `rtk bun run typecheck` initially caught a union inference problem in the new test fixture. Constructed the two script element variants separately; repeated typecheck: **pass**. Focused test repeated after this test-only adjustment: **pass**, 11 tests / 71 assertions. The full suite result above predates only this equivalent fixture construction adjustment.
- `rtk git diff --check`: **pass**.

## AC evidence

| AC | Result | Evidence |
| --- | --- | --- |
| AC-01 | Pass | Normal string JSON-LD regression renders valid JSON without warnings; original code fails. |
| AC-02 | Pass | Both real SSR renderers preserve structured values containing escaped script-closing input. |
| AC-03 | Pass | Existing title/fragment tests and raw HTML regression pass, along with full suite. |
| AC-04 | Pass | Authored head guide, generated manifest/index, docs check and production build. |

## Review and limitations

Main-session review covered the complete working diff relative to `1e97fdb`, including new feature documents and generated artifacts. **No major issues found** within the reviewed scope. No independent review was performed. No applicable ADR; no public API, dependency, package version, deployment, or database change. Existing client head reconciliation is unchanged; this work does not claim to verify JSON-LD updates across browser navigation. A browser run is not applicable to the server normalization regression; real renderer output and warning assertions cover the changed boundary.

Plan adjustment: the guide's new heading also requires the generated docs manifest, and the standard docs build refreshes sitemap metadata; both are included as generated documentation, within existing authorization. No additional product scope.

No docs/README.md or PROGRESS.md exists in this framework repository; completion is recorded here rather than introducing an unrelated project-wide document. No open implementation blockers. Publishing and deployment were not performed; TavernRadar retains its existing compatible workaround until an upstream release is adopted.

[Canonical head guide](../../../app/routes/docs/rendering/head-meta.md) · [Context](context.md) · [Plan](plan.md)

## Release preparation — 2026-12-10

User authorization expanded in conversation entry 2 to commit, push and publish the next minor version. Target: 0.6.0, following current npm latest 0.5.1. README.md and .github/workflows/release.yml specify tag-driven versioning and trusted npm publishing; retain the repository manifest version as this process expects. `rtk bun run test:consumer`: **pass**, 1 test / 15 assertions, covering packing, installation, initialization, build and server start. Main was synchronized with origin/main before committing. A broad tag fetch encountered an existing historical v0.1.1 mismatch; no tag was overwritten. Fetching main without tags succeeded; remote v0.6.0 did not exist. Publication result remains pending at this commit.
