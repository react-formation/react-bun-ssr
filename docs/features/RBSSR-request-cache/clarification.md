# RBSSR-request-cache — Clarification

**Updated:** 2026-12-29 · **Owner:** RBSSR framework maintainer

Working evidence for [context](context.md) and [plan](plan.md). Labels: **Fact (user/source/repository)**, **Inference**, **Open**. Source IDs refer to the registry in [context](context.md#sources).

## 1. Scope and phases

- **Fact (user S1):** the request is to make per-request caching of SQL and API calls possible "like Next.js" so the same call is not executed twice inside one request.
- **Fact (S1):** the user asked for the work to follow the `$plan-feature` workflow on a new branch from `main`. The branch `feat/request-scoped-cache` was created from `main` at `0191840`.
- **Inference:** this is a planning-only request. It changes documentation only; implementation starts only after review and confirmation of [D1](ADR.md).
- **Phase 1 (proposed):** request store + `cache(fn)` helper + docs + tests.
- **Outside scope (proposed):** cross-request persistence, ISR, automatic `fetch` patching (M1), and dedupe between two separate HTTP requests (for example a prefetch request and the following navigation request).

## 2. Current and proposed behavior

Current request path (repository facts):

- `fetch(request)` in `createRequestExecutor` is the single request entry (`framework/runtime/request-executor.ts:1684-1714`); `createServer` and the CLI dev server both call it (`framework/runtime/server.ts`; `framework/cli/dev-runtime.ts:146`).
- Page document, transition, action and API requests each build one `RequestContext` (`framework/runtime/executable-route-runtime.ts:73-82`) and run the middleware chain with it, then the loader/action/API handler (`framework/runtime/middleware.ts:3`).
- `RequestContext.locals` is shared between middleware and loader, but the app must fill and check it by hand (`app/routes/docs/routing/middleware.md`).

Proposed (see [ADR](ADR.md) for the choice):

```mermaid
flowchart LR
  Q["fetch(request)"] --> RS["request store (new per request)"]
  RS --> MW["middleware · cache() reads store"]
  RS --> LD["loader / action / API handler"]
  LD --> PR["projectRouteDocument: head pass"]
  PR --> ST["renderToReadableStream (Suspense retries)"]
  ST --> DF["defer() settlements while streaming"]
  MW -.->|same wrapper + args| LD
  DF -.->|same wrapper + args| LD
  Q2["next fetch(request)"] --> RS2["fresh store"]
```

## 3. Existing implementation

| Behavior / invariant | Reader | Writer / owner | Inspected path and symbol | Change / consumers |
| --- | --- | --- | --- | --- |
| Single request entry point | server, dev server, tests | `createRequestExecutor` | `framework/runtime/request-executor.ts:1684` `fetch`; `:696` `fetchHandler` | EDIT: enter request store around the handler |
| Per-request context shared by pipeline | middleware, loader, action, API handler | `createRequestContext` | `framework/runtime/executable-route-runtime.ts:73`; `framework/runtime/types.ts:28` | Unchanged (no new field required) |
| Action context is a spread copy | action | `request-executor.ts:907` | `const actionCtx: ActionContext = { ...requestContext, ...actionBody }` | Constraint: do not key a store on `RequestContext` object identity |
| Loader runs once per request | page/transition | `request-executor.ts:1609-1634`, `:1174-1206` | `routeModules.route.loader(loaderCtx)` | Unchanged |
| Deferred settlement inside request | streaming | `framework/runtime/deferred.ts:80-120` | `prepareDeferredPayload` (`promise.then(...)`) | New consumer: cache works in deferred entries |
| Head elements serialized, then rendered again in stream | document request | `framework/runtime/document-projection.tsx:57-58`; `framework/runtime/render.tsx:307-331,374-385` | `renderToStaticMarkup(<Fragment>{headElements}</Fragment>)` then `HtmlDocument` render | Evidence that a component body can run twice per request |
| React `cache` unavailable | page render | `react` / `react-dom/server` 19.3.1 | `react/cjs/react.development.js:994`; `react-dom/cjs/react-dom-server.bun.development.js:5509` | Constraint: framework must own the store |
| Client bundles include `react-bun-ssr/route` | browser | `framework/runtime/build-tools.ts:76-100,319-337` | client entry imports route UI module; `dist/client` contains route-api exports | Constraint: `cache` must be browser-safe |
| `node:*` import policy | `docs:check` | `scripts/check-docs.ts:22,279-307` | only `node:path`, `node:fs` (watch), plus `compression.server.ts` exception | EDIT required for `node:async_hooks` exception |
| Public route API | app modules | `framework/runtime/route-api.ts` | re-exports helpers/types; API docs generated from it (`scripts/generate-api-docs.ts:449`) | EDIT: export `cache` + docs entry |
| Docs pipeline | docs app | `scripts/generate-api-docs.ts`, `build-docs-manifest.ts`, `build-search-index.ts` | `bun run docs:check`, `bun run docs:build` | Regenerate after adding export/doc |

## 4. Sources compared

- **Next.js (S3):** `React.cache` is documented as the way to dedupe ORM/database access per request; `fetch` GET memoization is automatic during a server render pass and explicitly does not apply in Route Handlers; both are scoped to one request.
- **React (S4):** `cache(fn)` caches by function identity and argument identity/value, caches thrown errors, only works with React Server Components, and creates an independent memoized function per `cache()` call.
- **React 19.3.1 in this repo (S6):** default `react` build exports `cache` as a pass-through; `react-dom/server`'s async dispatcher throws `Not implemented.` for `getCacheForType`. React's cache cannot be reused here; the parity target is the documented semantics, not the code.
- **Bun 1.5.0 (S7):** `AsyncLocalStorage` from `node:async_hooks` works and propagates through async boundaries in this runtime; browser builds of `node:async_hooks` resolve to `{}` inside `Bun.build` (target `browser`), so module-level construction must be guarded.
- **This repository (S5, S8):** no existing request store; `ctx.locals` is the only manual option; `docs:check` restricts `node:*` imports.

## 5. Facts and inferences

- **Fact (repository, `framework/runtime/request-executor.ts:1684-1714`):** every request enters `createRequestExecutor().fetch()`, including the dev server path (`framework/cli/dev-runtime.ts:146`).
- **Fact (repository, `framework/runtime/executable-route-runtime.ts:73-82`):** a fresh `RequestContext` is created per request; `actionCtx` is a shallow spread copy (`request-executor.ts:907-911`).
- **Fact (repository, `framework/runtime/document-projection.tsx:57-58`, `framework/runtime/render.tsx:307-331,374-385`):** document requests serialize head elements with `renderToStaticMarkup` and render the same elements again inside the document stream.
- **Fact (probe S7):** a component that suspends is rendered again after its promise resolves (`render-call` observed twice inside one `renderToReadableStream`).
- **Fact (probe S6):** `React.cache` from the installed default `react` build is a pass-through (two identical calls executed `fn` twice).
- **Fact (probe S7):** `AsyncLocalStorage` keeps its store across `await`, `setTimeout`, `renderToReadableStream`, Suspense retry and stream consumption that happens after the handler returned; two interleaved requests kept `req-A` / `req-B` separate.
- **Fact (probe S7):** `Bun.build` with `target: "browser"` replaced `node:async_hooks` with `{}`; a guarded `typeof AsyncLocalStorage === "function"` check avoided a module-load throw and made `cache` a pass-through.
- **Fact (repository, `scripts/check-docs.ts:22,279-307`):** only `node:path` and `node:fs` (watch) are allowed `node:*` imports, with a single-file exception for `framework/runtime/compression.server.ts`.
- **Fact (repository, `framework/runtime/module-loader.ts` `buildServerModule`, `createServerBuildConfig`):** every route, layout, middleware and server companion is bundled separately (`splitting: false`; `routeModuleLoadOptions.devSourceImports: false`), so one helper module can be evaluated once per bundle. Probe during implementation: middleware (source import in dev) + a route loader (bundled) calling the same `cache(fn)` wrapper executed the function twice; an explicit string key deduped it.
- **Inference:** an `AsyncLocalStorage` store entered in `createRequestExecutor().fetch()` is the smallest boundary that covers all request kinds (document, transition, action, API, static) without touching route contracts.
- **Inference:** `cache(fn)` keyed like `React.cache` (wrapper identity → argument tree) covers both SQL helpers (sync or async) and API helpers (`async () => (await fetch(...)).json()`) without changing call signatures.

## 6. Missing information

Documentation checked first (prompt, Next.js and React docs, repository docs), then code and tests.

| Question ID | Documentation checked / result | Code/tests checked / result | Asked to human / answer reference |
| --- | --- | --- | --- |
| M1 | Next.js docs (S3): automatic memoization applies to `fetch` GET during a server render pass and not to Route Handlers; `React.cache` is the documented primitive for DB/API helper dedupe. | No fetch wrapper or memoization exists in `framework/runtime`; `fetch` is not intercepted anywhere. | Pending — asked in the proposal handoff. Default: ship `cache(fn)` only; automatic `fetch` memoization becomes a follow-up if requested. |
| M2 | React docs (S4) and installed React (S6): `cache` is exported from the default package as a no-op outside a server context. Repository docs expose route helpers from `react-bun-ssr/route` (S8). | `route-api.ts` is bundled into client entries (`build-tools.ts:76-100`); `scripts/check-docs.ts` controls allowed `node:*` imports. | Pending — export path is a reversible default (route-api with browser pass-through); no answer needed to proceed after D1. |

| ID  | Open question / evidence gap | Owner | Impact / ACs / steps | Resolution needed | Default / readiness |
| --- | --------------------------- | ----- | ------------------- | ----------------- | ------------------ |
| M1 | Is automatic `fetch` GET memoization (Next.js parity) requested in addition to the `cache(fn)` wrapper for API helpers? | User / maintainer | Scope; AC-01; deferred step 5 | Answer yes/no | No — `cache(fn)` wrapper covers API helpers; automatic fetch is a separate proposal. Group C for step 5 only. |
| M2 | Should `cache` ship from `react-bun-ssr/route` (browser pass-through) or a new server-only subpath? | Maintainer | AC-07; step 1, step 3, step 4 | Confirm export path | `react-bun-ssr/route` with browser pass-through. Group B (reversible). |

## 7. Decisions and source conflicts

| ID  | Sources / conflict | Options and recommendation | Decision owner | Status / authorization evidence | Affected work |
| --- | ------------------ | -------------------------- | -------------- | ------------------------------- | ------------- |
| D1 | S6: React.cache unusable here. S7: ALS works on Bun 1.5.0. S8: node policy needs an exception. | **A (chosen):** ALS-backed request store + `cache(key, fn)` exported from route-api. **B:** explicit `ctx.cache` only (no ALS; helpers need `ctx`). **C:** automatic `fetch` memoization only. **D:** status quo (`ctx.locals`). See [ADR](ADR.md). | Maintainer | **Accepted 2026-12-29** — user: "ok go ahead and implement it" ([conversation](conversation.md) entry 3). | AC-01..AC-09; steps 1–4 |
| D2 | React docs S4: `cache` caches thrown errors for the same key. | **A (recommended):** cache rejections/errors for the remainder of the request (parity). **B:** evict the key on rejection so a later caller may retry. | Maintainer | Reversible default A (recorded in step 1). | AC-05; step 1 |
| D3 | React docs S4: keying is argument identity for objects/functions and value for primitives. Implementation probe: separately bundled server files evaluate a shared helper module twice, so wrapper identity is not shared across bundles. | **A (implemented):** explicit stable string key + React.cache argument keying. **B:** serialise arguments to a string key (collides on non-primitive values). | Maintainer | **Implemented** — revision recorded in [ADR](ADR.md) and [done.md](done.md). | AC-01, AC-02; step 1 |

## 8. Ownership

- Framework runtime: `framework/runtime/request-cache.ts` (NEW), `framework/runtime/request-executor.ts` (EDIT), `framework/runtime/route-api.ts` (EDIT), `scripts/check-docs.ts` (EDIT, node import exception), `scripts/generate-api-docs.ts` (EDIT, symbol description).
- Tests: `tests/framework/unit/request-cache.test.ts` (NEW), `tests/framework/integration/request-cache.test.ts` (NEW), `tests/framework/unit/build-tools.test.ts` or a new browser-build unit test (EDIT/NEW).
- Docs app: `app/routes/docs/data/request-cache.md` (NEW), `app/routes/docs/_sidebar.ts` (EDIT), generated API doc page and search index (regenerated).

## 9. Shared behavior and ADR need

- **Shared contract change:** new public export from `react-bun-ssr/route` and a new request-scope boundary in `createRequestExecutor().fetch()`. Existing loader, middleware, transition, action and API contracts stay unchanged.
- **Compatibility:** additive. Apps not calling `cache()` see no behaviour change. Apps calling `cache()` outside requests get the plain function back (no throw).
- **ADR:** yes — D1 is a real architectural tradeoff (ambient async-context store vs explicit context) with a `node:*` policy exception. [ADR.md](ADR.md) is **Proposed**; steps 1–4 are blocked until the maintainer confirms it.

## 10. Risks and assumptions

| ID  | Risk / assumption | Evidence or inference | Impact | Mitigation |
| --- | ----------------- | --------------------- | ------ | ---------- |
| R1 | A cached promise that never settles keeps the request store alive for the request lifetime. | Inference from ALS holding the store on pending async resources (S7). | Bounded memory; no leak after request ends. | Accepted; document that `cache()` is request-scoped. |
| R2 | A cached value stored in module-level state could be reused by a later request. | React.cache documents the same caveat (S4). | Cross-request data exposure if misused. | Document caveat; never persist `cache()` results in module scope. |
| R3 | Eager `new AsyncLocalStorage()` at module scope breaks browser bundles. | Verified: `Bun.build` browser target replaces `node:async_hooks` with `{}` (S7). | Client crash on route import. | Guarded construction + pass-through in browsers + regression test (AC-07). |
| R4 | Bun does not propagate ALS into `Worker` / `MessagePort` events. | `bun-types` nodejs-compat (S7). | Out of scope for request handling in this framework. | Document as not covered. |
| R5 | A client transition or `<Link>` prefetch is a separate request and therefore not deduped with the previous document request. | Request boundary is `fetch()` (S5). | Expected: matches Next.js per-request scope. | Document in the guide; AC-03. |
| R6 | The `node:*` policy exception could be seen as weakening the Bun-native rule. | AGENTS.md "Prefer Bun APIs … Keep node:path…" (S2). | Policy drift. | Single-file allowlist entry with the same shape as the compression adapter exception; comment explains that Bun has no native async-context API. |
