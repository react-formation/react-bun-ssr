# Changelog

All notable changes to `react-bun-ssr` are documented in this file.

## [Unreleased]

## [0.8.1] - 2026-12-29

### Fixed

- Client navigation checks the 30-second expiration on every lookup and respects `Cache-Control: no-store`. Default transitions now fetch fresh data on click after an intent prefetch. Use `prefetch="none"` to avoid speculative requests.
- Returning a `Response` from `onRequest` before calling `next()` skips framework execution. Observer exceptions still allow the request to proceed. Configuration types now accept `runtimeOptions.resolvePaths`.
- Client routing prefers a matching index over an empty catch-all. A JSX root can load a plain server companion such as `root.server.ts` alongside `root.tsx`.
- Responsive images use their declared width for the fallback URL, or 384 pixels in fill mode.
- Streamed head scripts stay within the managed markers, and navigation updates JSON-LD content when the script attributes stay the same.

## [0.8.0] - 2026-12-29

### Added

- Added `cache(key, fn)` from `react-bun-ssr/route` to memoize SQL queries, API calls, and other server helpers for one HTTP request. Repeated and concurrent calls with the same key and arguments execute once and share the result across middleware, loaders, actions, API handlers, `defer()` settlements, and rendering. Thrown errors and rejections are cached for the request; the helper passes through outside a request and in browser bundles. The explicit key stays stable across separately bundled server modules.

### Docs and tests

- Added the [Request Cache guide](https://react-bun-ssr.dev/docs/data/request-cache), API reference entry, and cross-links from the Loaders and Middleware guides; regenerated API docs, docs manifest, search index, and sitemap.
- Added unit, browser-build, and integration coverage for document, transition, action, API, production-build, and concurrent-request behavior.

## [0.7.1] - 2026-12-24

### Fixed

- Browser builds of the root package now exclude the Bun HTTP server and gzip adapter. This fixes missing `node:zlib` exports when bundling navigation telemetry with Bun 1.5.
- Added `react-bun-ssr/client` for `subscribeToNavigationLifecycle` and its `ClientNavigationLifecycleEvent` type. Both import paths share the same navigation session.

## [0.7.0] - 2026-12-24

[Release notes](https://github.com/react-formation/react-bun-ssr/releases/tag/v0.7.0) · [Streaming measurements and configuration](https://react-bun-ssr.dev/blog/bun-1-5-streaming-compression)

### Added

- Opt public HTML and JSON routes into streaming gzip. Production builds can also precompress hashed JavaScript and CSS with Brotli and gzip. Both options default to off.
- Configure TLS and HTTP/2 on the production listener with HTTP/1.1 fallback. Embedded fetch handlers keep their existing behavior.

### Changed

- Updated CI and Docker to Bun 1.5.0. The package minimum remains Bun 1.3.14. See the [Bun release notes](https://bun.sh/blog/bun-v1.5) and [RBSSR measurements](./docs/features/RBSSR-bun-1-5/results.md).
- Enabled gzip for eligible requests to the docs homepage and preserved progressive rendering for deferred data.

## [0.5.1] - 2026-12-07

### Fixed

- Replaced the hardcoded English document language with request-scoped language metadata in both SSR rendering paths. Hydration, soft navigation, and browser history now use the same resolved language without sharing state across concurrent requests. Unconfigured applications retain the English default, and attribute values are safely escaped.

### Added

- Added the synchronous `documentLang` export for root, layout, and page modules and their server companions, with the public `DocumentLangFn` type available from `react-bun-ssr` and `react-bun-ssr/route`. Callbacks receive URL, params, matched page loader data, and error context; the deepest nonblank value wins. Applications own locale selection.

### Docs and tests

- Added EN/FR API examples to the rendering guide, README, and `llms.txt`; documented server-companion support and corrected document ownership in the hydration guide. Regenerated API docs, docs manifest, and search index.
- Added regression coverage for both SSR paths, attribute escaping, concurrent requests, language inheritance and defaults, error/not-found documents, hydration, soft navigation, and browser history.

## [0.5.0] - 2026-12-04

### Added

- Added the `react-bun-ssr/image` entry point with the `<Image>` component and local image optimization.
- Added benchmark, examples, roadmap, and React Bun SSR comparison pages to the docs site.
- Added structured data, sitemap generation, and SEO metadata auditing for the docs site.

### Changed

- Refined the request and client navigation internals while keeping the public package root stable.
- Refreshed the docs site design and installation guidance.
- Raised the minimum supported Bun version to `1.3.14` and updated Bun, TypeScript, React, and test dependencies.
- Improved production image deployment checks and documentation.
- Centralized route document projection so SSR documents and client transitions share one path for render payloads, client payloads, managed head markup, and document assets.
- `rbssr init` now scaffolds new apps with `react-bun-ssr` pinned to `latest` instead of the package version of the local CLI runtime.

### Tests

- Added focused coverage for image rendering and optimization, route document projection, client navigation, and scaffolded package metadata.
- Expanded SEO, package, and production build checks.

## [0.4.1] - 2026-04-07

### Changed

- Deepened the server runtime around a dedicated internal request executor so page HTML, API, internal action, internal transition, static asset, and dev endpoint handling now share one request boundary.
- Deepened the internal action/transition transport around a dedicated route wire protocol that owns action submission, transition stream parsing, deferred payload revival/settlement, and redirect/document fallback planning.
- `createServer()`, route action hooks, and client navigation/runtime orchestration are now thinner layers over those internal seams. No package-root API changes were introduced in this release.

### Tests

- Added direct request-executor integration coverage for page HTML, static/dev endpoints, API, action, and transition requests.
- Added direct route-wire-protocol boundary coverage for action transport, transition streaming, deferred settlement, redirect/document fallback behavior, and redirect-depth handling.

## [0.4.0] - 2026-03-27

### Breaking

- Page-route document mutations are no longer supported. Non-`GET/HEAD` requests to page routes now return `405`.
- `useActionData` has been removed from:
  - `react-bun-ssr`
  - `react-bun-ssr/route`
- SSR action payload plumbing via `actionData` was removed. Loader payloads remain `loaderData`-only.

### Added

- First-class server-only route model with `*.server.ts` / `*.server.tsx` support for:
  - `app/root.server.tsx`
  - `app/routes/**/_layout.server.tsx`
  - page route companions (`app/routes/**/page.server.tsx`)
  - global middleware (`app/middleware.server.ts`)
  - nested middleware (`app/routes/**/_middleware.server.ts`)
  - API route files (`app/routes/api/**.server.ts`)
- New `createRouteAction<TState>()` export in `react-bun-ssr/route` for direct React 19 form actions:
  - `useActionState(action, initialState)` where `action = createRouteAction<TState>()`
- Internal action endpoint: `POST /__rbssr/action?to=...` with typed envelopes:
  - `data`
  - `redirect`
  - `catch`
  - `error`
- Typed locals augmentation surface:
  - `AppRouteLocals` (root + route entrypoints)
  - threaded through middleware, loaders, actions, and API handlers
- Response mutation primitives on request context:
  - `ctx.response.headers.set/append/delete`
  - `ctx.response.cookies.get/set/delete`
- Security helpers:
  - `assertSameOriginAction`
  - `sanitizeRedirectTarget`

### Changed

- `useRouteAction` is still supported and now shares the same action transport path as `createRouteAction`.
- Companion merge behavior now allows `action` in both base + companion only when base `action` is a marked client stub (`createRouteAction`).
- Server runtime strips client action stubs from server-executed modules, preventing accidental server execution of client stubs.
- Route scanning/build/dev flows treat `.server` files as server-only and keep them out of client bundling.
- Dev/runtime behavior now consistently reloads for `.server` changes in dev paths.

### Fixed

- Bun-only/server-only imports can now live in server companions without leaking into browser bundles.
- Staged response headers/cookies are committed consistently across plain data, redirects, middleware short-circuits, transition paths, and explicit `Response` returns.
- `ctx.locals` typing now works end-to-end without app-level type-recovery hacks.

### Docs

- Updated framework docs and API docs to the `useActionState + createRouteAction` model.
- Updated README, `app/public/llms.txt`, and `AGENTS.md` with the new action/server-companion guidance.
- Regenerated:
  - API docs (`app/routes/docs/api/*.md`)
  - docs manifest (`app/routes/docs/docs-manifest.json`)
  - search index (`app/routes/docs/search-index.json`)

### Tests

- Added/updated unit + integration coverage for:
  - server-only companions and `.server` route scanning/build behavior
  - action endpoint envelope behavior
  - `createRouteAction` and `useRouteAction` compatibility
  - response mutation commit semantics
  - typed locals usage across middleware/loader/action/API
  - page-route mutation `405` behavior and migration path messaging

### Migration

- For page mutations, move to React 19 actions:
  - UI route file: `export const action = createRouteAction<TState>()`
  - server companion: `export const action: Action = async (ctx) => { ... }`
  - component: `const [state, formAction] = useActionState(action, initialState)`
- Move Bun-only imports into `*.server.ts(x)` files.
- Replace `useActionData` usage with `useActionState` state handling.
- `useRouteAction` can remain temporarily for backward-compatible migrations.

## [0.3.2] - 2026-03-06

### Added

- New streaming doctype wrapper utility (`prependDoctypeStream`) with dedicated coverage for cancel/error/reader-lock behavior.

### Fixed

- `rbssr init` now scaffolds a fully usable starter app shape (`package.json`, `tsconfig`, `.gitignore`, CSS module, favicon) with updated docs and tests.
- Router `onNavigate` listener lifecycle is now stable across render/commit cycles and initial navigation emission.
- Streamed document rendering now handles doctype prepending without reader lock/cancel edge-case regressions.
- Runtime POSIX I/O helpers now await process completion correctly (directory creation/removal reliability improvements).
- Sitemap build tooling now supports injecting a custom git executable for lastmod lookup and improved git-unavailable fallback behavior.
- Managed head reconciliation no longer uses `innerHTML` in node signatures, reducing client transition diff cost and avoiding false mismatches from formatting-only changes in inline `script` and related head nodes.
- Dev app file watching no longer recurses through linked framework copies under `app/node_modules`, avoiding `EMFILE` failures in docs dev/e2e environments.


### Changed

- Package metadata was refreshed for npm discoverability (description/keywords/homepage/license) and aligned to the `0.3.x` line.
- Client route snapshot ordering is now normalized with a shared specificity sorter before hydration payload emission, making the client matcher contract explicit and stable for static-vs-dynamic route precedence.

## [0.3.1] - 2026-03-03

### Fixed

- `rbssr init` now scaffolds a usable starter app out of the box.

### Changed

- Follow-up framework/docs separation cleanup after the `0.3.0` split (`build-tools`, `client-runtime`, tree composition paths, and package smoke metadata checks).

## [0.3.0] - 2026-03-03

### Added

- `onNavigate` callback support in client navigation flow.
- Public config now allows removing default `cache-control` headers via `null` values in response header rules.

### Changed

- Framework/package boundary split was completed (framework artifacts and runtime/package ownership isolated from docs app concerns).
- Head/meta rendering semantics were tightened: deterministic title/meta resolution and deeper deduplication behavior.

### Fixed

- Production build path now consistently forces production `NODE_ENV` semantics.
- Title updates now remain correct across SSR and client transitions.
- Dev client/watch runtime integration was hardened to support analytics script injection lifecycle in dev snapshots.

## [0.2.0] - 2026-03-02

### Added

- New dedicated dev runtime and route table modules (`dev-runtime`, `dev-route-table`) for CLI dev orchestration.
- New client transition core module to isolate transition parsing/guard logic from UI wiring.

### Changed

- Major runtime/CLI optimization and refactor pass across build tools, module loading, route adaptation, matcher behavior, render/server flow, and client runtime internals.
- CLI command/internal entrypoints were reorganized to reduce coupling between command parsing, dev orchestration, and build/start flows.
- Framework test harness coverage expanded substantially (unit/integration/e2e) to lock runtime contracts before `0.3.x` changes.

### Fixed

- Package publishing metadata for trusted npm publishing was corrected.

## [0.1.2] - 2026-03-01

### Changed

- No framework runtime/CLI/API changes in this release.

## [0.1.1] - 2026-03-01

### Added

- First tagged public release line for `0.1.x`.

> Note: there is no separate `v0.1.0` tag in this repository. `0.1.x` history begins at `v0.1.1`.

[Unreleased]: https://github.com/react-formation/react-bun-ssr/compare/v0.8.1...HEAD
[0.8.1]: https://github.com/react-formation/react-bun-ssr/compare/v0.8.0...v0.8.1
[0.5.0]: https://github.com/react-formation/react-bun-ssr/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/react-formation/react-bun-ssr/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/react-formation/react-bun-ssr/compare/v0.3.2...v0.4.0
[0.3.2]: https://github.com/react-formation/react-bun-ssr/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/react-formation/react-bun-ssr/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/react-formation/react-bun-ssr/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/react-formation/react-bun-ssr/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/react-formation/react-bun-ssr/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/react-formation/react-bun-ssr/releases/tag/v0.1.1
