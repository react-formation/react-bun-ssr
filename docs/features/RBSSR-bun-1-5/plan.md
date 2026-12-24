# RBSSR-bun-1-5 — Execution plan

[Scope and acceptance criteria](context.md) · [Risks](clarification.md) · [ADR](ADR.md) · [Authorization](conversation.md)

Planning only. A means technically ready once implementation is requested. B uses reversible measurement defaults. C has no remaining steps. The user confirmed D1 and D2 on 2026-12-24. No release, live traffic experiment or deployment is authorized.

## Waves and ownership

| Wave | Step | Phase / readiness | Requires | Parallel peers | Executor / focused verifier |
|---|---|---|---|---|---|
| 1 | T1 | P0 A | Capture base revision first | T2 in isolated baseline tree | 3 / 3 |
| 1–2 | T2 | P0 B | Base first, T1 for candidate | T1 during harness development only | 4 / 4 |
| 3 | T3 | P0 A | T1, T2, D1 | None | 5 / 4 |
| 4 | T4 | P1 A | T3 selector, D1 | T6 setup only | 4 / 4 |
| 4 | T6 | P1 B | T1, T2 methodology | T4 setup only, reserve machine for timing | 3 / 3 |
| 5 | T5 | P1 A | T1, D2. Serialize after T3/T4 when active because config overlaps. | None | 5 / 5 |
| 6 | T7 | A for integrated scope | All included steps | None | 3 / 3 |

T6 and T5 can advance independently if compression work is delayed. T2/T6 owners may adjust sample counts before comparing both sides and record the reason.

Scores specify preferred capability and reasoning for each assignment. 3 = balanced medium, 4 = strong high, 5 = strongest available very high. Inherit session model when overrides are restricted. At execution, give one executor per step only repository rules, its AC, listed sources, accepted decision sections, prerequisite results and owned paths. Use a different read-only verifier per step where available. Return diff, actual model if known, commands, observations, failures and limitations to the coordinator for the future implementation journal. Use sequential self-checks with independence limitations disclosed if delegation is unavailable.

### T1 — Upgrade together · AC-01 · S3–S5

**EDIT** package.json, bun.lock, Dockerfile, .github/workflows/ci.yml and .github/workflows/release.yml. Moderate because test, packaging and container environments must agree. Save the original lockfile and build environment in an isolated baseline checkout. Select a released 1.5.x patch with available matching types and images. Refresh only necessary lock entries. Preserve the published minimum. Audit async assertions, CSS output, mode selection, file errors and request aborts. Fix demonstrated incompatibilities only, recording affected paths. Revert all pins together on failure.

**Verify** frozen install, CI commands below, clean container build and local /docs GET. Run a packed consumer on 1.3.14 with options absent. Compare any failure against the base before proposing engine changes. Check dev edits still reload. Review generated CSS on the same pages in both builds.

### T2 — Establish a production baseline · AC-02 · S2, S5, S6

**NEW** scripts/bench-ssr.ts and tests/framework/fixtures/bun-ssr/ for a deterministic public page, delayed Suspense boundary and JSON response. Difficulty comes from separating header timing from decoded content and avoiding build or cache bias. Use production build/start in disposable directories, direct loopback, identical source fixtures and machine. Build each revision with its own pins. Compare identity first. Record OS, CPU, commit, versions, flags, body sizes and build differences. Use the same artifact on both runtimes as an additional control where compatible.

**Verify** independently repeat alternating runs. Proposed default is 3 rounds per side, 20 warmups and 100 measured GETs per round at concurrency 1, then 16. Capture p50/p95 headers, first decoded shell marker and end, throughput, errors, CPU and peak RSS. Record compressed body bytes before decoding. Separately hold deferred data until the client sees the shell, with a bounded timeout to detect buffering. Reject incorrect bodies, timeouts and unexplained errors. Report variation and investigate repeatable regressions before release. CLI/wire proof is sufficient for timing. Browser hydration follows in T3.

### T3 — Stream eligible responses · AC-03 · S5–S6, D1

**EDIT** framework/runtime/{types,config,server}.ts, rbssr.config.ts, tests/framework/unit/config.test.ts and scripts/bench-ssr.ts. **NEW** framework/runtime/compression.server.ts and tests/framework/integration/compression.test.ts. Run bun install after new framework files per AGENTS.md. Security and stream lifecycle make this the highest-risk response change.

Implement the confirmed opt-in at the production wire boundary after middleware. Use Bun CompressionStream and a shared Accept-Encoding selector. Start with gzip for successful public GET HTML/JSON. Audit /docs before opting in, including query reflection, nonces and serialized loader state. Exclude credentials, cookies, Set-Cookie, private or no-store responses, secret-bearing pages, internal streams, SSE, upgrades, ranges, bodyless responses and already encoded bodies. Preserve no-transform. Never buffer a stream to determine length. Avoid compressing tiny known bodies when identity is acceptable.

**Verify** run real production HTTP requests with absent, wildcard, weighted and refused encodings including identity;q=0. Return 406 when no offered representation is acceptable. Merge Vary on negotiable responses including identity. Preserve other headers, avoid stale strong validators and lengths, test HEAD parity without a body, 304, abort and backpressure. Compare decoded deterministic fixtures to identity. Repeat T2 on 1.5 with gzip on/off. Verify browser hydration and deferred UI after early shell. If gzip holds the shell, leave streaming compression disabled pending a proven fix. Test embedded fetch and excluded requests independently.

### T4 — Build and serve hashed variants · AC-04 · S7, D1

**EDIT** framework/cli/commands.ts, framework/runtime/{build-tools,request-executor,types,config,server}.ts and tests/framework/integration/server.test.ts. Complex because public copies, static aliases and caches share paths. Reuse T3 negotiation. Capture emitted JS/CSS including split chunks from bundleClientEntries. Check public collisions before copying. Use native gzip and brotli streams with bounded concurrency. Keep only smaller variants in a private build directory outside the public tree, indexed by exact emitted asset and current build. Preserve original files. Treat missing metadata from older builds as identity only.

**Verify** build twice with an asset removed or changed. Fetch through the production listener using br, gzip and identity. Compare decoded bytes, original MIME, immutable caching, Vary, validators, HEAD, conditional GET and range behavior. Probe direct variant URLs, path traversal, public lookalikes, missing variants and build flag off. Ensure no public file can supply a variant. Measure build time and extra disk bytes. Verify browser chunk loading without console errors.

### T6 — Measure image optimization · AC-06 · S8

**NEW** scripts/bench-images.ts. **EDIT** tests/framework/integration/server-image.test.ts only for missing correctness checks. Moderate because codecs may change bytes without changing image validity. Use deterministic synthetic local fixtures under a temporary public root. Exercise /_rbssr/image with fixed widths, fit and quality on both runtimes. Separate fresh process and warmed runs. Reuse T2 reporting conventions with no simultaneous load.

**Verify** repeat on the same host. Decode JPEG, PNG, WebP and supported AVIF outputs and inspect dimensions, MIME, byte size and cache headers. Report unavailable codecs explicitly. Check malformed parameters, traversal, missing files and no enlargement. Compare latency, CPU and peak RSS by format. Use endpoint evidence, with browser rendering checked at final integration. No new quality or byte-budget API.

### T5 — Direct HTTPS · AC-05 · S2, S5, D2

**EDIT** framework/runtime/{types,config,server}.ts and tests/framework/unit/config.test.ts. **NEW** tests/framework/integration/https.test.ts. High risk from key custody and protocol negotiation. Keep host and port semantics. Load credentials at production startup only. Fail closed on missing, mismatched or unsupported options. Do not serialize material into build output or client code. Leave dev-runtime.ts and hosted configuration unchanged.

**Verify** ephemeral local certificate and trusted test CA, no production keys. Request the same route with curl --http2 and --http1.1 and inspect the negotiated version, response and decoded stream. Test invalid key pairs, plaintext defaults, no key leakage, clean shutdown and HMR. Use an h2-capable client if local curl lacks support. Verify compression over both protocols if included.

### T7 — Document verified behavior · AC-01 through AC-06 · S3, S6

**EDIT** app/routes/docs/deployment/{configuration,bun-deployment}.md and app/routes/docs/rendering/streaming-deferred.md for delivered behavior only. **NEW** results.md in this proposal at execution for paired tables, environment, commands and limitations. Moderate because docs and generated references must match supported versions. Document defaults, safe path selection, proxy behavior, rollback and opt-in requirements. Regenerate affected API docs, manifests and search artifacts through repository scripts only.

**Verify** follow the documented configuration in a clean consumer, run docs checks and open built pages. Compare each performance statement with measured data. Remove claims lacking evidence.

## Final verification assignments

Freeze one integrated revision including new files. Use isolated ports and checkouts or serialize. All three roles report against the same snapshot.

1. **Automated runner · 4** — Use AC-01 through AC-06 and all step fixtures. Run bun test, bun run docs:check, bun run docs:build in order, then bun run typecheck, bun run test:consumer and bun run test:e2e. Verify CI unit/integration jobs and container smoke. Playwright starts dev by default, so repeat production wire tests separately. Record commands, versions and failures. Missing Docker or browser support leaves those checks open for CI.
2. **Full code and ADR reviewer · 5** — Read-only review of complete diff, shared consumers, [ADR](ADR.md) status, config defaults, credentials, content negotiation, cache isolation, cancellation, recovery and measurement validity. Return file-specific findings and uncovered criteria. Label self-review if independent review is unavailable.
3. **Manual verifier · 4** — Start the production fixture and docs locally. Inspect network headers and decoded HTML, navigate routes, observe deferred reveal, hydration, image display, CSS and keyboard interaction on desktop and narrow viewport. Check initial content with JS disabled and verify dev reload separately. Inspect both TLS protocols with a trusted client. No locale or theme changes intended. If browser access fails, record HTTP evidence separately and leave visual verification open.

Fix defects and rerun affected checks against the updated snapshot. Close only with proof for every included AC, explicit outstanding gaps, rollback instructions and recorded decision status. Do not publish or deploy.

## 2026-12-24 implementation note

T3 needs explicit sync flush for progressive decoding. Bun 1.5.0 CompressionStream emits only the gzip header before close for a short shell. Use Bun's built-in node:zlib and node:stream adapters in the server-only compressor with a file-specific policy exception. Keep native CompressionStream for offline variants. This preserves D1 without a package dependency. See [journal](done.md).
