# TR-rbssr-document-language — Implementation plan

**Status:** Implemented and verified; see [journal](done.md) · **Date:** 2026-12-07 · **Baseline:** `aa0a1caa3e9b420e2b9ef146bffce1a42fe6832f`

Implements [context and ACs](context.md). The user explicitly requested implementation, so all steps are group A; no group B defaults or group C gates remain. No release or TavernRadar edit is authorized. Clarification and ADR files are omitted: requirements are complete and this small additive metadata export follows an existing pattern.

## Trace and proposed contract

**Fact (S4–S5):** There is no document-attribute mechanism. `head`/`meta` are evaluated from per-request URL, params, loader data and error. `projectRouteDocument` builds server and serialized client payloads for normal, error, catch and not-found documents/transitions. Both renderers hardcode `lang="en"`. React hydrates only `#rbssr-root`; the outer document is framework-owned. Navigation revives a destination payload and updates the managed head before rendering the new tree. Server companions are allowlisted; client projections omit server lifecycle exports.

**Proposal D1:** Add `documentLang: DocumentLangFn` to root/layout/page modules and server companions, using the existing head context shape. Resolve root → layouts → route, with the deepest nonblank string winning and English as the default. Carry the resolved string in the existing payload; do not re-evaluate application callbacks in the browser. Render via React escaping in the stream and `Bun.escapeHTML` in the string renderer; assign the DOM `lang` property on hydration and committed navigation. No mutable process-level language state. Applications own language-tag validity and selection; blank/undefined results inherit.

**Risk R1:** A browser-only update could hide incorrect SSR. Verify raw HTML separately from the hydrated DOM. **Risk R2:** Client re-evaluation could drift or pull server-only code into bundles. Verify a server-companion callback and transport the resolved value. **Risk R3:** Navigation back to an unconfigured route could retain French; test reset to English and history.

## Ordered steps and waves

Execute sequentially in the main session; no delegation is authorized.

| Wave / step | Readiness / difficulty | Owned paths and dependencies | Completion / proof / review focus |
| --- | --- | --- | --- |
| 1 — Reproduce | A / 2 | EDIT `tests/framework/integration/server-html.test.ts`; no dependency | A French HTTP fixture fails on raw `html lang`; inspect actual renderer, hydration and navigation ownership before implementation. Covers AC-01/03/05. Browser not needed for this step. |
| 2 — Implement and regress | A / 3 | EDIT `framework/runtime/{types,index,route-api,module-loader,document-projection,render,client-runtime}`; EDIT focused unit/integration tests; depends on 1 | Typed callback resolves per request and both renderers/payloads agree; concurrent EN/FR, default, inheritance, escaping, error/not-found and companion tests pass. Covers all ACs. Review serialization, default compatibility and server/browser boundaries. |
| 3 — Browser and docs | A / 3 | NEW locale fixture route/companion under `app/routes/framework-test`; EDIT `tests/framework/e2e/transitions.e2e.ts`, authored rendering guides and API generator descriptions; regenerate API/search artifacts; depends on 2 | Playwright proves raw SSR, hydration with no errors, soft locale changes and history/reset. EN/FR example explains app-owned selection and framework-owned document. Run focused tests, `bun test`, `bun run docs:check`, `bun run docs:build`, and typecheck. Review complete working diff including new files. |

New E2E coverage is needed because unit tests cannot establish actual hydration or client-runtime DOM updates. No colors, layout, responsive rules or input controls change; theme/viewport/contrast checks are not relevant. No database or migrations are involved. The journal `done.md` will record actual proof, review scope and remaining limitations. Canonical rendering docs are updated; absent project-wide progress files will not be invented. Publishing and consumer upgrades remain outside this task.

## 2026-12-07 follow-up — Release authorization

The user's [second request](conversation.md) authorizes updated documentation and `llms.txt`, pushing this fix, and publishing a new npm version. It supersedes the earlier publishing exclusion for the framework only. Add release-facing README/llms/changelog guidance, run the packaged-consumer check, then commit the scoped changes and push main. After successful CI, tag that tested commit `v0.5.1` to invoke `.github/workflows/release.yml`, and verify npm `latest` and package contents. The tag owns the published version; the workflow rewrites `package.json` in its release job. No manual version bump, TavernRadar change, or unrelated workspace edit is needed.
