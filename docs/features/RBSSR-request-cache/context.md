# RBSSR-request-cache — Request-scoped memoization for SQL and API calls

**Status:** Draft · **Date:** 2026-12-29 · **Owner:** RBSSR framework maintainer

## Problem and goal

A single react-bun-ssr request can execute the same expensive server helper more than once: a session lookup called from middleware and again from the loader, a shared query called by two helpers, a deferred entry reusing a value already fetched in the loader, a head element tree serialized twice while building a document, or a component body React re-runs after a Suspense retry. Each repetition costs a SQL round-trip or an outgoing API call.

Next.js solves this with **request memoization** (S3): `React.cache(fn)` memoizes arbitrary functions for the lifetime of one server request (the documented way to deduplicate ORM/database calls), and `fetch` GET requests with identical URL and options are memoized automatically during a server render pass. The scope is explicitly one request: *"Each request gets its own memoization scope with no sharing between requests."*

react-bun-ssr has no equivalent. Its SSR renderer is `react-dom/server`, not React Server Components; in the installed React 19.3.1 default build `cache(fn)` returns `fn` unchanged (S6), and the server renderer's async dispatcher throws `Not implemented.` for `getCacheForType` (S6). Today an app can only pass values through `ctx.locals` by hand (S8), with no built-in in-flight dedupe.

**Goal:** add a first-class request-scoped memoization helper, `cache(fn)`, exported from `react-bun-ssr/route`, that runs a wrapped SQL query or API-call helper once per request for equal arguments and shares the result across middleware, loader, action, API handler, deferred promises and React rendering, while keeping every request isolated.

**Feasibility (verified 2026-12-29 on Bun 1.5.0 + React 19.3.1):** possible. Bun implements `AsyncLocalStorage` (`node:async_hooks`) and propagates its store through `await`, timers, `renderToReadableStream`, Suspense retries, stream consumption after the handler returns, and across interleaved concurrent requests (S7). Two constraints were found: the repository's `node:*` import policy must allow this one runtime import (S8), and the browser build replaces `node:async_hooks` with `{}` (S7), so the storage must be created behind a guarded check and `cache` must be a pass-through in browsers.

## Existing and proposed behavior

Existing (repository facts, S5):

- `createRequestExecutor(...).fetch(request)` is the single entry point for every HTTP request, including the CLI dev server (`framework/runtime/request-executor.ts:1684`, `framework/cli/dev-runtime.ts:146`).
- Each request builds a `RequestContext` (`request`, `url`, `params`, `cookies`, `locals`, `response`) shared by middleware, loader, action and API handler (`framework/runtime/executable-route-runtime.ts:73`; `framework/runtime/types.ts:28`).
- A page loader runs once per request; `RequestContext.locals` is today the only shared per-request store (`app/routes/docs/routing/middleware.md`).
- No request memoization primitive exists in `framework/runtime`.

Proposed:

- A per-request store is created and entered at the request boundary in `createRequestExecutor().fetch()`.
- `cache(key, fn)` (from `react-bun-ssr/route`) memoizes calls by explicit key plus arguments for the duration of that store: primitives by value, objects/functions by identity (React.cache parity for arguments).
- The key is an explicit string because react-bun-ssr bundles each route, layout, middleware and server companion separately (`framework/runtime/module-loader.ts`), so one helper module can exist as multiple module instances with different function identities.
- Calls outside a request run `fn` directly; browser builds get a pass-through `cache`.
- No cross-request persistence and no automatic `fetch` patching in this feature (see D1/M1).

## User stories and scope

- As an app developer, I can wrap a SQL query helper (`bun:sqlite`, `Bun.sql`) in `cache()` so middleware, loader, deferred entries and rendered components share one query per request.
- As an app developer, I can wrap an outgoing API call helper in `cache()` so the same HTTP fetch runs once per request.
- As an app developer, I can rely on cached values never crossing a request or user boundary.
- In scope: request store and boundary, `cache(fn)` public helper, browser no-op safety, propagation across request kinds, documentation and generated API docs.
- Non-goals: persistent / cross-request caching (`unstable_cache`, `'use cache'`, ISR); automatic GET `fetch` memoization (separate decision M1); sharing memoized values between separate HTTP requests, including `<Link>` prefetch and the following navigation; caching loader output across routes.

## Requirements and acceptance criteria

| ID    | Criterion | Basis | Phase |
| ----- | --------- | ----- | ----- |
| AC-01 | Within one HTTP request, repeated calls with the same `cache(key, fn)` key and equal arguments execute `fn` once and return the same result (for async functions the same promise). | Inference — proposed (user S1) | 1 |
| AC-02 | Concurrent calls for the same key and arguments that start before the first settles share the in-flight execution; different arguments execute independently. | Inference — proposed | 1 |
| AC-03 | Requests are isolated: sequential and concurrent requests each execute `fn` in their own store; no value is shared across requests. | Inference — proposed (S3, S4) | 1 |
| AC-04 | Dedupe holds across the request pipeline: middleware → loader, helper → helper, loader → `defer()` settlement, head element rendering, and React rendering including a Suspense retry; action and API requests dedupe middleware + handler. | Inference — proposed | 1 |
| AC-05 | If `fn` throws or rejects, that error is returned to every caller of the key for the rest of the request and `fn` is not invoked again for it (React.cache parity). | Inference — proposed (S4) | 1 |
| AC-06 | Outside a request scope (module init, scripts, tests without a server), `cache(fn)` calls `fn` directly without caching or throwing. | Inference — proposed | 1 |
| AC-07 | `react-bun-ssr/route` stays importable by browser builds; `cache` is a pass-through there and no async-context object is constructed at module load. | Inference — proposed (S6, S7) | 1 |
| AC-08 | No framework state retains a request store after the request ends and its stream/promises settle; a later request starts empty. | Inference — proposed | 1 |
| AC-09 | `cache` is documented in the docs app (guide + generated API reference + search index) and `docs:check` / `docs:build` pass. | Fact (S2) | 1 |

Functional requirements: `cache(key, fn)` requires a non-empty string key (`TypeError` otherwise); arguments are keyed by value for primitives and identity for objects/functions; the memoized wrapper keeps the original function's signature; two wrappers created with the same key share entries in a request.

Non-functional requirements: no cross-request or cross-user data exposure; no memory retention beyond the request; no change to existing `RequestContext`, loader, action, transition or API behaviour; zero added dependencies.

## Journey

A document request that calls `getViewer()` in middleware, in the loader, in a deferred entry and in a head element:

```mermaid
flowchart LR
  R1["Request 1 · new store"] --> M["middleware: getViewer()"]
  M -->|miss| DB["SQL / API"]
  DB --> L["loader: getViewer() · hit"]
  L --> H["head render: getViewer() · hit"]
  H --> D["defer(): getViewer() · hit"]
  D --> S1["response"]
  R2["Request 2 · new store"] --> M2["middleware: getViewer()"]
  M2 -->|miss| DB2["SQL / API"]
  DB2 --> S2["response"]
```

## Sources

| ID  | Source / exact location | Revision / status | Read date | Access / limits |
| --- | ----------------------- | ----------------- | --------- | --------------- |
| S1 | User request in this session ([conversation](conversation.md), entries 1–2) | 2026-12-29 | 2026-12-29 | Read |
| S2 | `AGENTS.md`, `package.json`, `.github/workflows/ci.yml` | HEAD 0191840 | 2026-12-29 | Read |
| S3 | Next.js docs · Fetching Data (`https://nextjs.org/docs/app/getting-started/fetching-data`, `lastUpdated: 2026-09-01`) and fetch API reference (`https://nextjs.org/docs/app/api-reference/functions/fetch`, `lastUpdated: 2026-08-18`) | 2026-09-01 / 2026-08-18 | 2026-12-29 | Read (memoization sections) |
| S4 | React docs · `cache` (`https://react.dev/reference/react/cache`, raw `reactjs/react.dev` main) | main | 2026-12-29 | Read |
| S5 | Framework source: `framework/runtime/request-executor.ts`, `executable-route-runtime.ts`, `types.ts`, `document-projection.tsx`, `render.tsx`, `deferred.ts`, `middleware.ts`, `build-tools.ts`, `route-api.ts`, `module-loader.ts`; `framework/cli/dev-runtime.ts` | HEAD 0191840 | 2026-12-29 | Read |
| S6 | Installed React / React DOM 19.3.1: `react/cjs/react.development.js:994`, `react/cjs/react.react-server.development.js:599`, `react-dom/cjs/react-dom-server.bun.development.js:5509` | 19.3.1 | 2026-12-29 | Read |
| S7 | Bun 1.5.0: `bun-types` nodejs-compat (AsyncLocalStorage implemented); local probes (ALS propagation through `renderToReadableStream`, Suspense retry, stream consumption after handler return, interleaved concurrent requests; `Bun.build` browser target replaces `node:async_hooks` with `{}`; guarded init safe) | 2026-12-29 | 2026-12-29 | Read (probe scripts were disposable, not committed) |
| S8 | Docs app: `app/routes/docs/data/loaders.md`, `app/routes/docs/routing/middleware.md`, `app/routes/docs/api/react-bun-ssr-route.md`, `scripts/check-docs.ts:22,279-307`, `scripts/generate-api-docs.ts:449` | HEAD 0191840 | 2026-12-29 | Read |

## Vocabulary and related documents

- **Request memoization** — reusing the result of a function call for the duration of one HTTP request only.
- **Request store** — the per-request map that holds memoized entries; created at the request boundary.
- **`cache(fn)`** — public wrapper that reads the current request store and memoizes `fn`.

[Implementation plan](plan.md) · [Clarification](clarification.md) · [Decision record](ADR.md) · [Conversation](conversation.md)
