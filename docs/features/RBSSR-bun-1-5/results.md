# Bun 1.5 measurements

## Production SSR and JSON · AC-02 and AC-03

On 24 December 2026 all twelve production runs delivered the decoded shell while the deferred value was still held. The server could only receive the final value after the client saw the shell and released the fixture gate. The fixture timed out after five seconds on failure. All 4,800 measured requests passed the status, encoding and body checks. Each round also included 80 warmups and one gated request.

At concurrency 16, gzip reduced the synthetic HTML body from 7,508 to 1,487 bytes and increased median decoded shell time from 1.26 to 1.58 ms. JSON throughput fell by about half despite the smaller body. These are loopback tradeoffs. The very repetitive test content compresses unusually well, and the test does not model network transfer time, TLS, a CDN or browser rendering.

### Method

- Apple M1 Pro, macOS 26.5 arm64, fixed Bun 1.4.5 client. The [runner](../../../scripts/bench-ssr.ts) creates a disposable [fixture](../../../tests/framework/fixtures/bun-ssr), builds it with the selected server runtime, then runs the generated production entry point with NODE_ENV=production. Each round starts a fresh server.
- For the upgrade comparison, use two isolated copies of 6ed0176. Apply the T1 package.json and bun.lock to the candidate. Copy the same benchmark script and fixture into both trees. Run bun install --frozen-lockfile with the matching runtime in each. For the compression comparison, use the T3 working tree with the opt-in gzip listener and Bun 1.5.0 for both runs.
- Repeat each pair below three times, alternating sides. Run from the indicated checkout with the client runtime on PATH and absolute paths in BUN14 and BUN15. Each invocation prints server resource usage followed by the probe and measurement JSON.

```sh
# Upgrade pair, each in its own tree
BENCH_BUN="$BUN14" bun scripts/bench-ssr.ts
BENCH_BUN="$BUN15" bun scripts/bench-ssr.ts

# T3 pair, both in the same tree
BENCH_BUN="$BUN15" bun scripts/bench-ssr.ts
BENCH_BUN="$BUN15" bun scripts/bench-ssr.ts --gzip
```

Each route and concurrency level uses 20 sequential warmups and 100 measured GETs. HTML includes a 10 ms deferred timer for timed requests. JSON contains 1,024 repetitions of a seven-character string. Times run from request dispatch to fetch resolution, the first decoded shell marker and decoded body completion. The client counts encoded body bytes before decoding, excluding wire framing and headers. Tables show the median across rounds of each p50 / p95 pair in milliseconds, median body bytes and median requests per second with the observed round range. C is concurrency.

### Runtime upgrade · identity responses

| Mode | Route | C | Headers | Shell | End | Bytes | Requests/s (range) |
|---|---|---:|---:|---:|---:|---:|---:|
| 1.4.5 | / | 1 | 0.69 / 1.20 | 0.73 / 1.34 | 12.80 / 13.49 | 7506 | 78 (75–78) |
| 1.4.5 | / | 16 | 1.26 / 3.09 | 1.31 / 3.10 | 12.86 / 14.43 | 7508 | 1,106 (1,101–1,107) |
| 1.4.5 | /api/data | 1 | 0.19 / 0.29 | — | 0.20 / 0.31 | 7179 | 4,193 (3,798–4,416) |
| 1.4.5 | /api/data | 16 | 0.82 / 2.37 | — | 0.83 / 2.40 | 7179 | 14,493 (14,189–16,133) |
| 1.5.0 | / | 1 | 0.90 / 3.62 | 0.96 / 3.72 | 13.06 / 17.21 | 7506 | 72 (72–78) |
| 1.5.0 | / | 16 | 1.30 / 2.68 | 1.31 / 2.70 | 12.72 / 14.18 | 7508 | 1,100 (1,096–1,110) |
| 1.5.0 | /api/data | 1 | 0.23 / 0.34 | — | 0.24 / 0.35 | 7179 | 3,822 (3,237–4,833) |
| 1.5.0 | /api/data | 16 | 0.68 / 1.03 | — | 0.69 / 1.05 | 7179 | 21,325 (16,629–22,631) |

### Opt-in compression · Bun 1.5.0

| Mode | Route | C | Headers | Shell | End | Bytes | Requests/s (range) |
|---|---|---:|---:|---:|---:|---:|---:|
| Identity | / | 1 | 0.73 / 2.72 | 0.78 / 2.80 | 12.89 / 18.06 | 7506 | 72 (70–77) |
| Identity | / | 16 | 1.23 / 2.59 | 1.26 / 2.61 | 12.78 / 14.06 | 7508 | 1,109 (1,104–1,130) |
| Identity | /api/data | 1 | 0.22 / 0.32 | — | 0.23 / 0.34 | 7179 | 3,776 (3,455–4,292) |
| Identity | /api/data | 16 | 0.74 / 1.45 | — | 0.76 / 1.45 | 7179 | 19,234 (17,257–21,979) |
| Gzip | / | 1 | 0.86 / 1.96 | 1.01 / 2.28 | 13.02 / 14.95 | 1487 | 76 (72–76) |
| Gzip | / | 16 | 1.12 / 3.07 | 1.58 / 3.97 | 12.98 / 15.30 | 1487 | 1,090 (1,076–1,102) |
| Gzip | /api/data | 1 | 0.24 / 0.32 | — | 0.31 / 0.59 | 74 | 2,924 (2,437–3,301) |
| Gzip | /api/data | 16 | 1.10 / 2.25 | — | 1.53 / 2.54 | 74 | 9,239 (8,711–9,661) |

### Server resource cost

Each figure is the median across three complete server lifetimes including startup, the gate, warmup and both workloads. Build and client costs are excluded.

| Comparison | Mode | CPU (ms) | Peak RSS (MiB) |
|---|---|---:|---:|
| Runtime | 1.4.5 | 444.2 | 103.6 |
| Runtime | 1.5.0 | 467.7 | 94.2 |
| T3 | Identity | 420.8 | 87.3 |
| T3 | Gzip | 533.3 | 100.4 |

The runtime comparison showed higher single-request shell p95 on 1.5.0 and nearly unchanged shell p50 at concurrency 16. The repeated 1.5.0 identity test also showed a variable tail. The short runs shared a development machine, and each runtime built its own assets. These samples cannot isolate the cause of the tail or establish a production speedup. Recheck on an idle deployment-class host with a common build before drawing a release performance conclusion.

## T6 · Image optimizer

On the same Apple M1 Pro, the Bun 1.4.5 driver alternated `bun scripts/bench-images.ts` and `BENCH_BUN=/tmp/rb15tool/node_modules/.bin/bun bun scripts/bench-images.ts` for three pairs. Set BENCH_BUN to the absolute candidate binary path when repeating. Each version ran the same RBSSR server code on loopback with the default macOS system image backend.

Each format used a fresh server process. The driver generated a 960×480 PNG from a synthetic gradient checkerboard in a disposable public directory. It requested `/_rbssr/image` with width 320, fit inside and quality 80. Every first response decoded successfully at 320×160 in the requested format. The driver checked MIME and immutable caching for every request. First-request latency excludes server startup. Warm latency uses 20 warmups and 100 sequential GETs. CPU and peak RSS cover the server lifetime. Entries are medians across the three rounds.

| Format | Bun | First (ms) | Warm p50 (ms) | Warm p95 (ms) | CPU (ms) | Peak RSS (MiB) | Body (bytes) |
|---|---|---:|---:|---:|---:|---:|---:|
| JPEG | 1.4.5 | 9.62 | 2.38 | 2.61 | 315.77 | 55.30 | 4,115 |
| JPEG | 1.5.0 | 9.08 | 1.59 | 1.79 | 244.36 | 53.31 | 4,115 |
| PNG | 1.4.5 | 15.35 | 8.26 | 8.80 | 1,024.13 | 51.03 | 14,642 |
| PNG | 1.5.0 | 9.89 | 2.87 | 3.13 | 365.31 | 47.42 | 17,165 |
| WebP | 1.4.5 | 12.30 | 5.02 | 5.37 | 629.85 | 53.22 | 2,226 |
| WebP | 1.5.0 | 9.95 | 2.57 | 2.96 | 339.33 | 47.33 | 2,226 |
| AVIF | 1.4.5 | 60.97 | 11.54 | 13.91 | 1,403.20 | 94.88 | 2,656 |
| AVIF | 1.5.0 | 64.60 | 10.99 | 12.97 | 1,343.15 | 93.89 | 2,656 |

All four warm medians fell on this fixture. PNG output grew 17.2%, and the first AVIF request took longer. Recheck with representative photographs and the deployment platform's codecs before changing image defaults.

## T4 · Production asset build

On macOS arm64 with Bun 1.5.0, an isolated docs checkout at 6ed0176 with the runtime upgrade and asset changes ran `bun bin/rbssr.ts build` six times with precompression off, on, on, off, off, on. Elapsed times were 172, 190, 206, 177, 186 and 204 ms. Median build time rose from 177 to 204 ms. The 76 Brotli files used 242,140 bytes for 868,609 input bytes. The 75 gzip files used 259,331 bytes for 868,442 input bytes. Both sets added 501,471 bytes excluding metadata. Originals remained available. A CDN that already compresses assets may see no further transfer savings.
