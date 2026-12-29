# RBSSR-request-cache — Implementation plan

**Status:** Agreed — implemented (see [done.md](done.md)) · **Date:** 2026-12-29 · **Baseline:** 0191840 (branch `feat/request-scoped-cache`)

Implements [context](context.md). [Clarification](clarification.md) · [Decision record](ADR.md)

## Authorization and gates

- Requested mode: planning, then implementation authorized 2026-12-29 — user: *"ok go ahead and implement it"* ([conversation](conversation.md) entry 3).
- Existing authorization: branch `feat/request-scoped-cache` created from `main`; proposal documents under `docs/features/RBSSR-request-cache/`.
- Decisions: **D1** accepted 2026-12-29 ([ADR](ADR.md)) — steps 1–4 implemented. **M1** — automatic `fetch` memoization still out of scope unless confirmed (step 5 remains deferred).
- Optional documents omitted: none — `done.md` created when implementation started.

## Approach and current behavior

There is no request memoization today. Every request enters `createRequestExecutor().fetch()` (`framework/runtime/request-executor.ts:1684-1714`); route preparation builds one `RequestContext` (`framework/runtime/executable-route-runtime.ts:73-82`) shared by middleware, loader, action and API handler; `ctx.locals` is the only manual per-request store. A document request serializes head elements with `renderToStaticMarkup` (`framework/runtime/document-projection.tsx:57-58`) and renders them again inside the document stream (`framework/runtime/render.tsx:307-331,374-385`); Suspense retries re-run a boundary's component body (probe S7); `defer()` settlements run inside the same request (`framework/runtime/deferred.ts:80-120`).

React's own `cache` cannot be reused: default React 19.3.1 `cache` is a pass-through (`react/cjs/react.development.js:994`) and `react-dom/server`'s async dispatcher throws `Not implemented.` for `getCacheForType` (`react-dom/cjs/react-dom-server.bun.development.js:5509`).

The smallest correct change (D1 option A):

1. `framework/runtime/request-cache.ts` (NEW): a guarded `AsyncLocalStorage<RequestCacheStore>` (from `node:async_hooks`), `runWithRequestCache(fn)` and `cache(key, fn)` (explicit key — see ADR revision note).
2. Wrap the body of `createRequestExecutor().fetch()` with `runWithRequestCache(...)` so every request kind gets a fresh store and stream/deferred continuations inherit it.
3. Export `cache` from `framework/runtime/route-api.ts` (the daily route entry point) as a browser pass-through.
4. Allow the single `node:async_hooks` import in `scripts/check-docs.ts` (same shape as the existing `compression.server.ts` exception).
5. Cover with unit, integration and browser-build tests; document and regenerate API docs.

## Readiness

| Group | Steps | Reason / referenced item |
| --- | --- | --- |
| A — can proceed | none | Planning only; implementation awaits D1 confirmation |
| B — provisional | Step 1 export path (route-api + browser pass-through) | Reversible default for M2; matches React's default no-op build |
| C — blocked | Steps 1–4 | D1 (ADR confirmation) |
| C — blocked | Step 5 | M1 (scope answer from maintainer) |

## Dependencies and waves

| Wave | Steps / difficulty / preferred model tier | Owned paths and resources | Prerequisites | Parallel peers / reason |
| --- | --- | --- | --- | --- |
| 1 | Step 1 · 4 · strong coding model, high reasoning | `framework/runtime/request-cache.ts`, `framework/runtime/request-executor.ts`, `framework/runtime/route-api.ts`, `scripts/check-docs.ts`, `tests/framework/unit/request-cache.test.ts` | D1 confirmed | none — foundation |
| 2 | Step 2 · 3 · balanced coding model, medium/high | `tests/framework/integration/request-cache.test.ts` | Step 1 | Step 3, Step 4 |
| 2 | Step 3 · 2 · lightweight model, medium | `tests/framework/unit/request-cache-browser.test.ts` | Step 1 | Step 2, Step 4 |
| 2 | Step 4 · 2 · lightweight model, medium | `app/routes/docs/data/request-cache.md`, `app/routes/docs/_sidebar.ts`, `scripts/generate-api-docs.ts`, generated docs files | Step 1 | Step 2, Step 3 |
| — | Step 5 · 4 · strong coding model, high reasoning | `framework/runtime/request-cache.ts` (fetch wrapper) | M1 = yes | none (blocked) |

```mermaid
flowchart LR
  S1["1: Store + cache(fn)"] --> S2["2: Integration tests"]
  S1 --> S3["3: Browser-bundle test"]
  S1 --> S4["4: Docs + generated artifacts"]
  M1["M1 decision"] -.-> S5["5: Auto fetch memoization (deferred)"]
```

## Step 1 — Request store and `cache(fn)` helper

- **Goal:** add the per-request store, enter it at the request boundary, expose `cache(key, fn)` from `react-bun-ssr/route`, and allow the single `node:async_hooks` import in the repo policy.
- **Covers:** AC-01, AC-02, AC-03, AC-05, AC-06, AC-07 (implementation half), AC-08 (unit level).
- **Touches:** NEW `framework/runtime/request-cache.ts`; EDIT `framework/runtime/request-executor.ts` (`fetch` boundary), `framework/runtime/route-api.ts` (export), `scripts/check-docs.ts` (single-file `node:async_hooks` exception); NEW `tests/framework/unit/request-cache.test.ts`.
- **Dependencies / blockers:** D1 (ADR confirmation).
- **Readiness / difficulty / wave:** C / 4 / 1.
- **Difficulty rationale:** small code but concurrency, public API and data-isolation semantics; a missed guard leaks data across requests or breaks client bundles.
- **Executor / preferred model:** implementation subagent; strong coding model with high reasoning; fallback: main session.
- **Parallel with:** none — supplies the contract for steps 2–4.
- **Inputs / outputs:** confirmed [ADR](ADR.md) D1; outputs `cache(fn)` export, `runWithRequestCache`, keying (D3 default), error caching (D2 default).
- **Done when:** `cache(key, fn)` runs a sync or async function once per store for repeated and concurrent equal-argument calls, shares entries across wrappers with the same key (bundled module copies), keys arguments by value/identity, caches thrown/rejected errors for the request, passes through outside a store, guards `AsyncLocalStorage` construction so browser builds load it, and `createRequestExecutor().fetch()` enters a new store per request.
- **Verify:** `bun test ./tests/framework/unit/request-cache.test.ts`; `bun run typecheck`; `bun run docs:check` (node policy passes).
- **Browser check:** not applicable at this step (no UI); browser-bundle proof is step 3.
- **Review focus:** boundary placement in `fetch()`; no `RequestContext` shape change; no module-level references to cached values; guarded storage construction; error semantics parity with React.cache; single-file policy exception.

### Minimal implementation subagent brief

Implement D1 option A only. Read `docs/features/RBSSR-request-cache/ADR.md`, `context.md` AC-01–AC-08 and `clarification.md` D2/D3, R1–R3. Key files: `framework/runtime/request-executor.ts:1684-1714` (wrap the `fetch` body), `framework/runtime/route-api.ts` (export `cache`), `scripts/check-docs.ts:22,279-307` (exception pattern from `compression.server.ts`). Mirror React.cache keying: wrapper identity → per-argument Map/WeakMap tree; store the promise for thenables; cache thrown/rejected errors for the request; return `fn` unchanged when no store exists (outside requests and browsers). Allowed writes: the five paths above plus `tests/framework/unit/request-cache.test.ts`. Do not change `RequestContext`, loaders, middleware, transitions, actions or API routes. Do not touch pre-existing unrelated working-tree changes. Run the listed checks, then return the diff, commands/results and AC evidence.

### Step verification assignment

- **Verifier / model:** different subagent when available; balanced coding model, medium/high reasoning; fallback: main-session self-review marked as such.
- **State / prerequisites:** step 1 integrated; unit tests runnable with `bun`.
- **Focused E2E:** run a small Bun script that starts two interleaved `runWithRequestCache` scopes, calls one `cache()`-wrapped async function with the same argument in both, and confirms each scope runs `fn` once and neither sees the other's value.
- **If E2E cannot run yet:** whole-pipeline proof is deferred to step 2.
- **Returned evidence:** commands, pass/fail, AC coverage, defects and limits.

## Step 2 — Cross-request-kind integration coverage

- **Goal:** prove dedupe through the real HTTP entry point for document, transition, action and API requests, including streaming and concurrency.
- **Covers:** AC-01, AC-02, AC-03, AC-04, AC-06, AC-08.
- **Touches:** NEW `tests/framework/integration/request-cache.test.ts` (fixture app built with `createServer`/`createRequestExecutor`, following `tests/framework/integration/server.test.ts` and `request-executor.test.ts`).
- **Dependencies / blockers:** step 1.
- **Readiness / difficulty / wave:** C / 3 / 2.
- **Difficulty rationale:** several request kinds, streaming and deferred settlement need careful observation of a shared counter.
- **Executor / preferred model:** implementation subagent; balanced coding model, medium/high reasoning.
- **Parallel with:** steps 3 and 4 (disjoint files).
- **Inputs / outputs:** step 1 export and semantics; outputs passing integration test suite and evidence per request kind.
- **Done when:** one document request where middleware, loader, a deferred entry and a head element call the same cached helper executes it once; a second request re-executes it; a transition request starts a fresh store; middleware + action share one call; middleware + API handler share one call; two concurrent requests stay isolated.
- **Verify:** `bun test ./tests/framework/integration/request-cache.test.ts`; then `bun run test:integration`.
- **Browser check:** not applicable (server-side behaviour; no UI).
- **Review focus:** isolation between concurrent requests; defer settlement and Suspense retry covered; no flakiness from timers/counters.

### Minimal implementation subagent brief

Read `context.md` AC-01–AC-08 and `clarification.md` §2. Write only `tests/framework/integration/request-cache.test.ts`. Use temp-dir fixture apps like `tests/framework/integration/server.test.ts` (`react-bun-ssr` symlinked to repo root). Counter must live in a module-scope `globalThis` field set by each test (as existing fixtures do). Cover the six scenarios in *Done when*.

### Step verification assignment

- **Verifier / model:** different subagent; balanced model, medium reasoning.
- **Focused E2E:** `bun test ./tests/framework/integration/request-cache.test.ts` — assert all scenarios fail if the store boundary is removed (spot-check by temporarily disabling the wrap in a scratch copy, not in the repo).
- **Returned evidence:** commands, pass/fail per AC, defects.

## Step 3 — Browser-bundle regression proof

- **Goal:** guarantee `react-bun-ssr/route` still builds and loads in a browser bundle when it exports `cache`.
- **Covers:** AC-07.
- **Touches:** NEW `tests/framework/unit/request-cache-browser.test.ts` (uses `Bun.build` with `target: "browser"` and imports the output; may reuse `tests/framework/unit/build-tools.test.ts` patterns).
- **Dependencies / blockers:** step 1.
- **Readiness / difficulty / wave:** C / 2 / 2.
- **Difficulty rationale:** small bounded test; guard pattern already verified by probe S7.
- **Executor / preferred model:** implementation subagent; lightweight model, medium reasoning.
- **Parallel with:** steps 2 and 4.
- **Inputs / outputs:** step 1 exported `cache`; outputs a test that fails on unguarded `AsyncLocalStorage` use.
- **Done when:** the test builds an entry that imports `{ cache }` from `react-bun-ssr/route` for `target: "browser"`, imports the built module, calls the wrapped function and receives the result without throwing.
- **Verify:** `bun test ./tests/framework/unit/request-cache-browser.test.ts`.
- **Browser check:** not applicable (build-level proof; no UI).
- **Review focus:** test isolates browser target from Bun runtime; asserts the built artifact evaluates without a module-load throw.

### Minimal implementation subagent brief

Read `context.md` AC-07 and `clarification.md` R3. Use `Bun.build({ target: "browser", ... })` on a temporary entry importing `cache` from the route entry, then dynamically import the built file and call a cached wrapper. Assert result and no throw. Write only `tests/framework/unit/request-cache-browser.test.ts`.

### Step verification assignment

- **Verifier / model:** different subagent; lightweight model, medium reasoning.
- **Focused E2E:** run the test; then temporarily (scratch copy, reverted) remove the `typeof AsyncLocalStorage === "function"` guard and confirm the test fails.
- **Returned evidence:** commands, pass/fail, defects.

## Step 4 — Docs and generated artifacts

- **Goal:** document `cache()` for app authors and refresh generated docs.
- **Covers:** AC-09.
- **Touches:** NEW `app/routes/docs/data/request-cache.md`; EDIT `app/routes/docs/_sidebar.ts`, `scripts/generate-api-docs.ts` (SYMBOL_DETAILS entry for `cache`), cross-link from `app/routes/docs/data/loaders.md` and `app/routes/docs/routing/middleware.md`; regenerate `app/routes/docs/api/react-bun-ssr-route.md`, `app/routes/docs/search-index.json`, `app/routes/docs/docs-manifest.json` with the repository scripts (never by hand).
- **Dependencies / blockers:** step 1 (export name and semantics).
- **Readiness / difficulty / wave:** C / 2 / 2.
- **Difficulty rationale:** documentation plus generated artifacts; main risk is stale generated files.
- **Executor / preferred model:** implementation subagent; lightweight model, medium reasoning.
- **Parallel with:** steps 2 and 3.
- **Inputs / outputs:** exported `cache` and semantics from step 1; outputs docs page, sidebar entry, regenerated artifacts, docs checks green.
- **Done when:** guide explains per-request scope, keying (primitives by value, objects by identity), cached errors, pass-through outside requests/browser, that transitions and prefetches are new requests, and that results must not be stored in module scope; SQL (`bun:sqlite`/`Bun.sql`) and `fetch` examples included; `docs:check` and `docs:build` pass.
- **Verify:** `bun run scripts/generate-api-docs.ts && bun run scripts/build-docs-manifest.ts && bun run scripts/build-search-index.ts`, then `bun run docs:check` and `bun run docs:build`.
- **Browser check:** not applicable (static markdown page).
- **Review focus:** accurate semantics matching ADR; frontmatter fields required by `scripts/check-docs.ts`; sidebar slug registration; generated files match script output.

### Minimal implementation subagent brief

Read `context.md` AC-09, `ADR.md`, `clarification.md` D2/D3/R2/R5, and `app/routes/docs/data/loaders.md` for frontmatter/style. Write the guide at `app/routes/docs/data/request-cache.md`, add it to `app/routes/docs/_sidebar.ts` under Data, add the `cache` description in `scripts/generate-api-docs.ts`, then run the generator scripts and both docs checks.

### Step verification assignment

- **Verifier / model:** different subagent; lightweight model, medium reasoning.
- **Focused E2E:** `bun run docs:check` and `bun run docs:build`; spot-check the rendered guide page contains the semantics list.
- **Returned evidence:** commands, pass/fail, generated files changed.

## Step 5 — Automatic GET `fetch` memoization (deferred, blocked by M1)

- **Goal (only if M1 = yes):** memoize identical GET `fetch` calls per request like Next.js, in addition to `cache(fn)`.
- **Covers:** AC-01 extension (new AC required before implementation).
- **Touches:** `framework/runtime/request-cache.ts` (fetch wrapper inside `runWithRequestCache`).
- **Dependencies / blockers:** M1 answer; step 1.
- **Readiness / difficulty / wave:** C / 4 / —.
- **Why deferred:** response bodies are single-use (requires cloning/teeing), streaming and `AbortSignal` semantics must be preserved, only safe GETs qualify, and Next.js excludes route handlers. Not estimated until M1 is answered.

## Verification and UI requirements

| Risk / AC | Proof method / command | Why this level is sufficient |
| --- | --- | --- |
| AC-01, AC-02, AC-03, AC-05, AC-06, AC-08 | `bun test ./tests/framework/unit/request-cache.test.ts` | Direct module semantics: keying, in-flight sharing, error caching, isolation, pass-through. |
| AC-01..AC-04, AC-08 | `bun test ./tests/framework/integration/request-cache.test.ts` | Drives the real `createServer`/`createRequestExecutor` path across document, transition, action and API requests, including streaming. |
| AC-07 | `bun test ./tests/framework/unit/request-cache-browser.test.ts` | Catches unguarded `node:async_hooks` use in browser builds. |
| AC-09 | `bun run docs:check`, `bun run docs:build` | CI gates for API docs, manifest, search index, links and node-import policy. |
| Regression | `bun run typecheck`, `bun run test:unit`, `bun run test:integration` | Required CI checks (`.github/workflows/ci.yml`). |

UI requirements: not applicable — no UI, locale, theme, keyboard, mobile or no-JS change. No new browser E2E: the real HTTP entry point is exercised by integration tests, and the only browser-relevant risk (client bundle safety) is covered by step 3.

## Final verification assignments

| Role | Model tier / reasoning and rationale | Minimal context and scope | Commands / journeys and expected evidence | Environment / dependencies / fallback |
| --- | --- | --- | --- | --- |
| Automated test runner | balanced coding model, medium reasoning (test breadth, not design) | AC-01–AC-09, changed paths, required suite | `bun run typecheck`, `bun test ./tests/framework/unit/request-cache.test.ts`, `bun test ./tests/framework/integration/request-cache.test.ts`, `bun test ./tests/framework/unit/request-cache-browser.test.ts`, `bun run test:unit`, `bun run test:integration`, `bun run docs:check`, `bun run docs:build` | Integrated working tree with new files; fallback: coordinator runs the same commands and records it |
| Full code / ADR reviewer | strongest available model, high reasoning (concurrency + public contract) | Full diff incl. new files, `context.md`, `plan.md`, `ADR.md`, `clarification.md`, `route-api.ts`, `request-executor.ts`, `check-docs.ts` | Read-only defect report: store boundary, isolation, error caching, browser guard, policy exception shape, AC/ADR conformance with paths | Same integrated state; fallback: main-session review explicitly labelled non-independent |
| Manual verifier | balanced model, medium reasoning | AC-01–AC-04 and AC-07 user journey; runnable fixture or docs dev server | Start a dev server on a fixture route whose middleware and loader both call a `cache()`-wrapped helper; observe one execution per request (counter/log), a fresh execution on reload and on `<Link>` transition, and a working client bundle | Bun 1.5.0 local; fallback: integration test output if no UI is reachable, recorded as partial |

## Final verification and definition of done

- [ ] D1 confirmed (ADR status updated with evidence) before steps 1–4.
- [ ] Each AC has a step and actual proof; blocked ACs keep the feature incomplete.
- [ ] `bun run typecheck`, `bun run test:unit`, `bun run test:integration`, `bun run docs:check`, `bun run docs:build` pass.
- [ ] Browser-observable ACs: none — recorded as not applicable with reason.
- [ ] Separate final automated tests, code/ADR review and manual verification have results and actual executors.
- [ ] `done.md` created and maintained when implementation starts.
- [ ] Generated docs artifacts updated by scripts only.
- [ ] Pre-existing unrelated working-tree changes untouched.

## Later work

- Automatic GET `fetch` memoization (M1) — only if the maintainer requests Next.js-style automatic behaviour after reviewing this proposal.
- Cross-request caching/persistence — not requested; would be a separate proposal.
