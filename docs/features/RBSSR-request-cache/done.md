# RBSSR-request-cache — Implementation journal

Journal for [plan](plan.md) work. The coordinator performed all steps directly; delegation was not used (no subagent dispatch), so independent review is **not** claimed — see [Final verification roles](#final-verification-roles).

## Summary

| Step | Wave / difficulty | Executor | Status | ACs / evidence |
| --- | --- | --- | --- | --- |
| 1 — Request store and `cache(key, fn)` helper | 1 / 4 | coordinator (inherited session model) | done | AC-01, AC-02, AC-03, AC-05, AC-06, AC-07, AC-08; unit tests + integration |
| 2 — Cross-request-kind integration coverage | 2 / 3 | coordinator | done | AC-01..AC-04, AC-06, AC-08; 5 integration tests incl. production build |
| 3 — Browser-bundle regression proof | 2 / 2 | coordinator | done | AC-07; browser-target `Bun.build` test |
| 4 — Docs and generated artifacts | 2 / 2 | coordinator | done | AC-09; `docs:check`, `docs:build` |
| 5 — Automatic GET `fetch` memoization | — | — | deferred (M1 unanswered) | — |

## Setup

- **Baseline / branch:** `feat/request-scoped-cache` at `0191840` (from `main`).
- **Authorization:** user: *"ok go ahead and implement it"* (2026-12-29, [conversation](conversation.md) entry 3); D1 accepted in [ADR](ADR.md).
- **Environment:** Bun 1.5.0, React / React DOM 19.3.1, macOS (CET).
- **Checks run:** `bun test tests/framework/unit/request-cache.test.ts`, `bun test tests/framework/unit/request-cache-browser.test.ts`, `bun test tests/framework/integration/request-cache.test.ts`, `bun run typecheck`, `bun run test:unit`, `bun run test:integration`, `bun run docs:check`, `bun run docs:build`, `bunx tsc --noEmit` (all pass; see below).

## Activity log

| Time / actor / model | Plan step / action | What happened and why | Evidence / result | Remaining work / next action |
| --- | --- | --- | --- | --- |
| 2026-12-29 13:20 / coordinator | Step 1 / edit | Added `framework/runtime/request-cache.ts` (guarded `AsyncLocalStorage`, `runWithRequestCache`, `cache`), wrapped `createRequestExecutor().fetch()` with `runWithRequestCache`, exported `cache` from `framework/runtime/route-api.ts`, added single-file `node:async_hooks` exception in `scripts/check-docs.ts`. | Files written; `bun run typecheck` clean. | Verify behaviour with real request pipeline. |
| 2026-12-29 13:27 / coordinator | Step 1 / investigation | Probe: middleware + route loader sharing a `cache(fn)` wrapper executed `fn` twice (calls: 2). Cause: `module-loader.ts` bundles each route/layout/middleware/companion separately (`splitting: false`; `routeModuleLoadOptions.devSourceImports: false`), so a shared helper module has one copy per bundle and a different function identity each time. | Probe output; code at `framework/runtime/module-loader.ts` (`buildServerModule`, `createServerBuildConfig`). | Revise API to explicit stable key. |
| 2026-12-29 13:31 / coordinator | Step 1 / deviation | Changed API from `cache(fn)` to `cache(key, fn)`: store keyed by the explicit string, arguments keyed as React.cache (primitives by value, objects/functions by identity); added `TypeError` for missing/empty key; documented why in module JSDoc, ADR revision note and guide. | `framework/runtime/request-cache.ts`; [ADR](ADR.md) revision note. | Re-run unit + integration tests. |
| 2026-12-29 13:32 / coordinator | Step 1 + 2 / tests | Wrote `tests/framework/unit/request-cache.test.ts` (12 tests) and `tests/framework/integration/request-cache.test.ts` (5 tests: document pipeline incl. head + defer, action, API, concurrent isolation, production build). | Unit 12 pass; integration 5 pass. | Browser-bundle proof. |
| 2026-12-29 13:34 / coordinator | Step 3 / test | Wrote `tests/framework/unit/request-cache-browser.test.ts`: builds `react-bun-ssr/route` consumer with `Bun.build({ target: "browser" })`, imports output, calls `cache(key, fn)` wrapper. | 1 pass; confirms no module-load throw (Bun browser target maps `node:async_hooks` to `{}`). | Docs. |
| 2026-12-29 13:36 / coordinator | Step 4 / docs | Added `app/routes/docs/data/request-cache.md`, sidebar entry, `cache` description in `scripts/generate-api-docs.ts`, cross-links in `loaders.md` / `middleware.md`; ran generators (`generate-api-docs`, `build-docs-manifest`, `build-search-index`, `build-sitemap`). | `docs:check` OK; `docs:build` complete. | Full suites. |
| 2026-12-29 13:38 / coordinator | Verification | Ran `bun run typecheck`, `bunx tsc --noEmit`, `bun run test:unit`, `bun run test:integration`. | typecheck exit 0; unit 201 pass / 0 fail; integration 60 pass / 1 skip (env-gated consumer smoke). | Record journal and leave review to maintainer. |

## Step 1 — Request store and `cache(key, fn)` helper

- **Status / executor / wave:** done / coordinator / 1.
- **Model / reasoning:** inherited session model (no override).
- **What:** NEW `framework/runtime/request-cache.ts`; EDIT `framework/runtime/request-executor.ts` (`fetch()` now runs `runWithRequestCache(() => handleRequest(request))`), `framework/runtime/route-api.ts` (`export { cache } from "./request-cache"`), `scripts/check-docs.ts` (single-file `node:async_hooks` exception); NEW `tests/framework/unit/request-cache.test.ts`.
- **Why:** D1 — framework-owned per-request memoization on Bun via `AsyncLocalStorage`; React's own cache is unavailable under `react-dom/server`.
- **Deviations:** API changed from `cache(fn)` (wrapper identity) to `cache(key, fn)` (explicit stable key) after the bundling discovery above; approved scope unchanged (D1 accepted), recorded in ADR revision note and conversation entry 3.
- **Checks run:** `bun test tests/framework/unit/request-cache.test.ts` → 12 pass; `bun run typecheck` → exit 0.
- **Step verifier:** coordinator (self); focused two-scope interleaving proof is part of the unit suite ("isolates concurrent requests").
- **Focused E2E evidence:** deferred to step 2 (now present there).
- **Browser evidence:** n/a at step; step 3 covers client bundle.
- **Failures and fixes:** initial design failed when helper module was imported from two separately bundled server files (probe: 2 calls); fixed by explicit key.
- **Review:** coordinator self-review; see limits.
- **Open:** none.

## Step 2 — Cross-request-kind integration coverage

- **Status / executor / wave:** done / coordinator / 2.
- **What:** NEW `tests/framework/integration/request-cache.test.ts` with fixture app (`app/lib/data.server.ts`, global middleware, page with head element + defer, transition route, form action, API routes) covering:
  - document request: middleware + loader + head component + `defer()` share one execution; second request re-executes; transition starts fresh store;
  - action request: middleware + action share one call;
  - API request: middleware + handler share one call;
  - concurrent requests isolated; next request starts empty;
  - production mode (middleware and routes bundled separately) still dedupes.
- **Checks run:** `bun test tests/framework/integration/request-cache.test.ts` → 5 pass; `bun run test:integration` → 60 pass, 1 skip.
- **Step verifier:** coordinator (self).
- **Focused E2E evidence:** real `createServer().fetch` entry point, HTML rendered with `viewer:alice` / `profile:alice`, counters asserted per request kind.
- **Failures and fixes:** production test initially expected `deferred: 0` after the API call; global middleware also calls `loadProfile`, so corrected expectation to `deferred: 1` (then `2` after the page request).
- **Review:** coordinator self-review.
- **Open:** none.

## Step 3 — Browser-bundle regression proof

- **Status / executor / wave:** done / coordinator / 2.
- **What:** NEW `tests/framework/unit/request-cache-browser.test.ts` builds an entry importing `cache` from `react-bun-ssr/route` with `Bun.build({ target: "browser" })`, imports the output, calls the wrapper.
- **Checks run:** `bun test tests/framework/unit/request-cache-browser.test.ts` → 1 pass.
- **Focused E2E evidence:** built artifact evaluates without throwing; `double(2) === 4`.
- **Review:** coordinator self-review.
- **Open:** none.

## Step 4 — Docs and generated artifacts

- **Status / executor / wave:** done / coordinator / 2.
- **What:** NEW `app/routes/docs/data/request-cache.md`; EDIT `app/routes/docs/_sidebar.ts`, `scripts/generate-api-docs.ts` (`cache` entry), `app/routes/docs/data/loaders.md`, `app/routes/docs/routing/middleware.md`; regenerated `app/routes/docs/api/react-bun-ssr-route.md`, `app/routes/docs/docs-manifest.json`, `app/routes/docs/search-index.json`, `app/public/sitemap.xml` via scripts.
- **Checks run:** `bun run scripts/generate-api-docs.ts`, `build-docs-manifest.ts`, `build-search-index.ts`, `build-sitemap.ts`; `bun run docs:check` → OK; `bun run docs:build` → build complete.
- **Review:** coordinator self-review of rendered API entry and guide.
- **Open:** none.

## Combined verification

- `bun run typecheck` → exit 0.
- `bunx tsc --noEmit` → exit 0.
- `bun run test:unit` → 201 pass, 0 fail (45 files).
- `bun run test:integration` → 60 pass, 1 skip (env-gated consumer smoke), 0 fail.
- `bun run docs:check` → OK.
- `bun run docs:build` → `[rbssr] build complete`.

## Final verification roles

| Role | Actual executor / model | Verified state | Actions / evidence | Result / limits / remaining owner |
| --- | --- | --- | --- | --- |
| Automated test runner | coordinator (inherited session model) — no subagent dispatched | working tree on `feat/request-scoped-cache` incl. new files | typecheck, tsc, test:unit, test:integration, docs:check, docs:build — all pass | pass; limits: single executor (same as implementer) |
| Full code / ADR reviewer | coordinator self-review (non-independent) | same working diff | Read diff of `request-cache.ts`, `request-executor.ts`, `route-api.ts`, `check-docs.ts`, tests, docs; checked D1/D2/D3 conformance, error caching, browser guard, boundary placement | no defects found; **independent review not performed** — maintainer to review |
| Manual verifier | not performed separately (no browser UI change) | — | Server-side journey is covered end-to-end by integration tests through the real `createServer().fetch` entry (document, transition, action, API, production build) | partial: no manual dev-server observation; browser E2E not applicable |

## Remaining work

- Independent code/ADR review by the maintainer (self-review only above).
- M1 / step 5 (automatic GET `fetch` memoization) remains deferred and unstarted.
- Commit not created by the coordinator (working tree left for review).
