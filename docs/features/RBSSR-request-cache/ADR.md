# D1 · Use an AsyncLocalStorage request store with a `cache(key, fn)` route API

**Status:** Accepted · **Date:** 2026-12-29
**Scope:** feature RBSSR-request-cache · **Decision owner:** RBSSR framework maintainer
**Human confirmation:** Confirmed 2026-12-29 — user: *"ok go ahead and implement it"* ([conversation](conversation.md) entry 3)
**Affected plan steps:** 1–4 — implemented, see [done.md](done.md)

react-bun-ssr renders with `react-dom/server`, where React's own `cache` is a pass-through and `getCacheForType` throws, so the framework must own request-scoped memoization. The chosen approach is a per-request store held in a `node:async_hooks` `AsyncLocalStorage`, entered in `createRequestExecutor().fetch()`, exposed as `cache(key, fn)` from `react-bun-ssr/route` with React.cache-compatible argument keying (primitives by value, objects by identity), an ordinary function outside requests and a pass-through in browsers. It covers middleware → loader → render → deferred in one place and needs one trailing `node:async_hooks` policy exception.

**Revision recorded during implementation (2026-12-29):** the proposal described `cache(fn)` keyed by wrapper identity. Implementation showed that react-bun-ssr bundles every route, layout, middleware and server companion separately (`framework/runtime/module-loader.ts` `buildServerModule`, `splitting: false`, `routeModuleLoadOptions.devSourceImports: false`), so the same helper module imported by two files is evaluated twice and yields different function identities (probe: middleware + route loader executed a shared `cache(fn)` helper twice). The key therefore became an explicit stable string: `cache(key, fn)`. Store, boundary, argument keying, error caching and pass-through behaviour are implemented as proposed.

## Considered options

| Option | Shape | Tradeoff |
| --- | --- | --- |
| **A — AsyncLocalStorage + `cache(key, fn)`** (chosen) | `const getUser = cache("app/lib/users.server.ts#getUser", async (id) => …)`; store entered at `createRequestExecutor().fetch()`; storage guarded for browsers. | Ambient for callers; covers helpers, loaders, middleware, actions, API handlers, deferred promises and render retries. Explicit key is stable across separately bundled server modules. Adds one `node:async_hooks` import (Bun implements it; no Bun-native equivalent) that needs a documented `docs:check` exception. |
| B — explicit `ctx.cache` only | `ctx.cache.getOrSet(key, fn)` on the request context; helper functions receive `ctx`. | No async-context machinery and no policy exception. But every helper needs `ctx` threaded through, and component render bodies / head elements cannot reach it without prop drilling. |
| C — automatic `fetch` memoization only | Patch `globalThis.fetch` inside the request to memoize GET by URL + options. | Closest to Next.js' automatic `fetch` behavior, but does nothing for SQL, and responses have single-use bodies, streaming, abort signals and non-GET semantics to handle. Kept as separate decision M1. |
| D — status quo | Apps store values in `ctx.locals` manually. | No new surface; every app reimplements lookups and none get in-flight dedupe. |

## Consequences

- One new runtime module (`framework/runtime/request-cache.ts`) and a boundary wrap in `createRequestExecutor().fetch()`; no change to `RequestContext`, loaders, actions, transitions or API routes.
- `docs:check`'s `node:*` allowlist gained a single-file exception for `framework/runtime/request-cache.ts → node:async_hooks`, shaped like the existing `compression.server.ts` exception.
- `cache` is exported from `react-bun-ssr/route`; browser bundles get a pass-through (Bun's browser build resolves `node:async_hooks` to `{}`, so storage creation is guarded).
- Errors are cached for the remainder of the request (D2 default, React.cache parity); argument keying follows React.cache (D3, with an explicit string key for the wrapper).
- `cache(key, fn)` throws a `TypeError` when the key is missing or empty, so a mistaken `cache(fn)` call fails loudly.
- Documented limits: per-request only (a transition or prefetch request is a new request); results must not be persisted in module scope; store is not propagated into Workers.

## References

- [Context](context.md) (S3 Next.js, S4 React, S6 React 19.3.1 sources, S7 Bun probes, S8 repository policy)
- [Clarification](clarification.md) D1, D2, D3, R2–R6
- [Plan](plan.md) steps 1–4; [implementation journal](done.md)
