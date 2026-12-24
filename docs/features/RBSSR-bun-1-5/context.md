# RBSSR-bun-1-5 — Bun runtime and response delivery

Local proposal · 24 December 2026 · [Plan](plan.md) · [Decisions](ADR.md) · [Evidence gaps](clarification.md) · [Request](conversation.md)

## Goal and scope

The user requested the P0 and P1 roadmap from the Bun review. Readers should see a progressive page with fewer transferred bytes. Operators should be able to deploy directly or keep existing proxy settings. Framework maintainers need measurements that separate runtime changes from compression effects.

**Fact (S9)** — A GET for /docs offering br and gzip returned HTTP/2 200 with no Content-Encoding and Cache-Control: no-transform. The 40,354-byte sample compressed offline to 7,520 bytes with gzip level 6. Four sampled JS/CSS responses already used Brotli. This single sample indicates potential savings. It establishes neither streaming latency nor the protocol used behind the proxy.

**Accepted architecture (D1 and D2) — intended journey** — A direct listener negotiates TLS if configured. The request takes the static or application path. A known asset can use a matching prebuilt representation. Eligible public responses can stream gzip after header finalization. The browser decodes the shell before deferred content resolves. Existing proxy users can leave both features disabled.

## Acceptance criteria

All criteria below are **Inference — proposed**. Phase scope comes from S1. IDs also identify the proof in [plan](plan.md).

| ID | Phase | Observable outcome |
|---|---|---|
| AC-01 | P0 | A single tested Bun 1.5.x patch builds and runs the app in CI and both container stages. Release tooling agrees. Older supported consumers still start with new features off. |
| AC-02 | P0 | Reproducible 1.4.5 and 1.5.x production comparisons report headers, decoded shell, deferred completion, errors and resource cost separately. The shell precedes a controlled deferred release. |
| AC-03 | P0 | Opted-in safe HTML and JSON shrink on representative fixtures, decode correctly, preserve no-transform, hydration, early shell and cancellation. Excluded requests and default embedded consumers retain identity behavior. |
| AC-04 | P1 | Optional production builds serve verified smaller Brotli/gzip JS and CSS variants with correct negotiation, MIME, caching and identity fallback. Dev and public files are unaffected. |
| AC-05 | P1 | A configured direct HTTPS server negotiates h2 and HTTP/1.1 on one port. Invalid TLS fails safely. Existing plaintext, HMR and managed proxy deployments remain functional. |
| AC-06 | P1 | Paired optimizer measurements report time, memory, size, dimensions and decode success by format with invalid-input regression coverage. No speedup is assumed. |

Out of scope are HTTP/3, a new Image API, standalone compilation, tooling replacements, remote deployments and infrastructure changes. No persistent data migration or new UI is planned.

## Sources

Read 2026-12-24. Repository references are relative to the RBSSR root at 6ed0176 plus local working changes. Partial means only relevant sections or samples were inspected.

| ID | Authority and location | Access |
|---|---|---|
| S1 | [Conversation](conversation.md), planning scope. gaudiauj.github.io at f8d32a2, skills/plan-feature/SKILL.md and linked planning references | Read. User-selected upstream workflow takes precedence over local copy. |
| S2 | [Bun 1.5 release notes](https://bun.sh/blog/bun-v1.5), 2026-12-18, HTTP/2, compression, images and upgrading. Installed bun-types 1.4.5 serve.d.ts and bun.d.ts | Partial. Vendor results use other workloads. HTTP/2 dates to 1.4.1 and compression formats already appear in 1.4.5 types. |
| S3 | AGENTS.md, docs/promptFromFeature/README.md, package.json, bun.lock, bunfig.toml, playwright.config.ts | Read rules and relevant configuration, partial lockfile. |
| S4 | Dockerfile, .github/workflows/ci.yml, .github/workflows/release.yml | Partial, pins and validation commands. |
| S5 | framework/cli/internal.ts, framework/cli/dev-runtime.ts, framework/runtime/{server,config,types,request-executor}.ts, rbssr.config.ts | Partial, listener lifecycle, config and request dispatch. |
| S6 | app/routes/docs/{deployment/configuration,deployment/bun-deployment,rendering/streaming-deferred}.md, app/middleware.ts, framework/runtime/render.tsx, tests/framework/integration/{server,server-html}.test.ts | Partial, streaming and caching contracts. |
| S7 | framework/cli/commands.ts, framework/runtime/build-tools.ts, framework/runtime/request-executor.ts | Partial, production output and static paths. |
| S8 | app/routes/docs/styling/images.md, framework/runtime/image-optimizer.server.ts, tests/framework/{integration/server-image,unit/image-optimizer}.test.ts | Partial, documented API, codecs and validation. |
| S9 | [Public docs](https://react-bun-ssr.dev/docs) and linked assets, prior review in this session | Partial, public HTTP samples only. No controlled 1.5 run. |
