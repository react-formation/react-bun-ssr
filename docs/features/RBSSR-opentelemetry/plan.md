# RBSSR-opentelemetry — Implementation plan

**Status:** Authorized and in progress · **Baseline:** `29fa1cc` (`main`); pre-existing unrelated worktree edits preserved.

## Authorization and steps

The user explicitly authorized framework implementation, an npm release after proof, and TavernRadar integration. TavernRadar's accepted ADR already approves the generic hooks and OpenTelemetry integration architecture; no additional architectural decision is introduced here.

| Step | Difficulty / tier | Owned outcome | Dependencies | Proof |
| --- | --- | --- | --- | --- |
| R1 | 4 / strong | Add optional server request observer and application-scoped context wrapper; expose it through `rbssr.config.ts`, CLI and `createServer`. | None | **Implemented:** integration proof covers configured callback, early responses, route/status/kind metadata, action errors and observer failure; app's context manager owns async isolation and stream body instrumentation. |
| R2 | 4 / strong | Add safe browser navigation lifecycle observer; preserve completion listener API. | None; same browser module files as R1 not shared | **Implemented:** unit tests cover start, success, soft/document redirects, stale abort, errors and throwing callback. |
| R3 | 3 / balanced | Document APIs/example; regenerate API docs and search index. | R1/R2 API stable | **Pass:** `bun run docs:check`, `bun run docs:build`. |
| R4 | 4 / strong | Run framework suites, consumer package smoke, build and package inspection; publish an intentional release, then TavernRadar pins exact version. | R1–R3 pass | **Local checks pass:** unit/integration, docs, consumer smoke, production docs build, typecheck, E2E and SEO audit. Push/CI/tag/registry verification remain. |

## Focus and constraints

- Keep OpenTelemetry optional and out of framework dependencies.
- Observer callbacks are isolated from application behavior. Do not retain request objects after request end.
- Do not expose raw URLs or request data; route identifiers are framework route IDs or bounded kinds.
- Preserve existing `subscribeToNavigation` shape and semantics.
- Preserve unrelated existing `AGENTS.md`, feature-workflow and `app/toto` worktree changes.
- No VPS deployment is owned by this framework package.

## Final assignments and fallback

The coordinator ran the framework suites, consumer/build checks and Playwright journey. A separate read-only reviewer inspected the complete feature diff twice, including response semantics, privacy, redirect terminals and stream/error handling; the second review found no remaining material defects. Push CI and the tag-triggered package release remain final proof. Manual UI proof is not applicable to this framework hook API; its browser contract is covered by Playwright and navigation-session tests.
