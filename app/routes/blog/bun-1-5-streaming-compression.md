---
title: How RBSSR 0.7.0 cut HTML transfer by 82% on Bun 1.5
description: A Bun 1.5 experiment with gzip, React Suspense, HTTP/2 and image resizing in react-bun-ssr, including the CPU cost and a test for accidental buffering.
section: Blog
author: gaudiauj
publishedAt: 2026-12-24
tags: bun,react,ssr,streaming,compression,http2,performance
---

The first time I compressed a short React shell on Bun 1.5, the server sent ten bytes. All ten belonged to the gzip header. The browser still had nothing to render.

That mattered more to me than the compression ratio. On a page with a slow loader, React can show the heading and a loading state while the data is still on its way. If the compressor holds that HTML until the loader finishes, the page gets smaller and the reader waits longer.

I ended up with **7,392 bytes of gzip for 40,352 bytes of HTML** on a local production build of the RBSSR docs. That's an 81.7% reduction in the response body. I also watched Chromium display the fallback while the server was still waiting for the data.

## What Bun 1.5 changed

The [Bun 1.5 release notes](https://bun.sh/blog/bun-v1.5) report a 5.7× improvement in gzip throughput and a 6.7× improvement in Brotli at quality 6 on Bun's 1 MB benchmark against 1.4.0. Bun also changed when its server sends headers for streamed responses. Headers can now reach the client before the first body chunk is ready.

Those changes made me want to measure three things separately. How soon did the headers arrive? When could the client decode the first useful HTML? How many bytes did the whole document take?

I started by running the same production fixture on Bun 1.4.5 and 1.5.0 with compression off. At 16 concurrent requests, median time to the decoded shell was **1.31 ms on both runtimes**. Throughput was close, too, at 1,106 and 1,100 requests per second respectively. Upgrading Bun alone left the HTML the same size.

## Why the docs still sent plain HTML

A request to the public docs offered Brotli and gzip. Cloudflare returned Brotli for the JavaScript and CSS I sampled. The HTML came back uncompressed with `Cache-Control: no-transform`.

RBSSR's docs middleware sets that directive deliberately. React streams scripts alongside HTML to reveal deferred content. I want intermediaries to leave those scripts alone. I kept the directive and moved gzip to the production listener, where the application can choose which responses are safe to compress.

The docs app opts in one exact path in `rbssr.config.ts`.

```ts
import { defineConfig } from "react-bun-ssr";

export default defineConfig({
  compression: { paths: ["/docs"] },
});
```

This option ships in [react-bun-ssr 0.7.0](https://github.com/react-formation/react-bun-ssr/releases/tag/v0.7.0). To upgrade an existing project, run `bun add react-bun-ssr@0.7.0`, rebuild and restart the production server. The framework default stays off. The listener skips requests with cookies, authorization headers or query strings, and skips private responses. Before adding a route, check what its loaders put into the HTML. A page that mixes secrets with input an attacker can control is a poor candidate for compression.

## A test that would hang if the shell were buffered

I gave a [React Suspense page](/docs/rendering/streaming-deferred) a loader that waits for a signal. The client sends that signal only after it decodes the heading. If gzip holds the heading until the response ends, neither side can make progress and the test times out.

Bun's Web `CompressionStream` exposed the problem with that ten-byte result. For live responses, RBSSR now uses Bun's built-in `node:zlib` implementation with `Z_SYNC_FLUSH`. That lets the decoder produce HTML at a chunk boundary while the gzip stream stays open. For static files, the build can use `CompressionStream` because the entire file is already available.

The client decoded the heading before release in all twelve benchmark runs. In a separate Chromium check, I saw “Loading” before I released the loader, then the resolved content. The browser loaded Brotli-compressed JavaScript and hydrated the page without errors.

## What gzip cost

I ran a second comparison on Bun 1.5.0, turning gzip on and off. These are medians across three rounds on an Apple M1 Pro over loopback. Each round used 20 warmups and 100 measured requests per route and concurrency level. The table shows 16 concurrent requests.

| Measurement | Plain | Gzip |
|---|---:|---:|
| Synthetic HTML body | 7,508 B | 1,487 B |
| Median time to decoded shell | 1.26 ms | 1.58 ms |
| 95th percentile time to decoded shell | 2.61 ms | 3.97 ms |
| HTML requests per second | 1,109 | 1,090 |
| JSON requests per second | 19,234 | 9,239 |

The JSON endpoint repeated the same short string 1,024 times. It compressed from 7,179 bytes to 74, yet throughput fell by about half. The server paid the CPU cost on every request, and the loopback connection gave it little opportunity to recover that cost through faster transfer.

The 82% figure in the headline comes from the actual docs HTML in Docker, separate from this synthetic fixture. It measures body bytes. To see whether a reader gets a faster page, I'd also measure over the network they use.

## Which files are worth compressing at build time?

For a self-hosted site, `compression: { precompress: true }` generates smaller Brotli and gzip variants of hashed JavaScript and CSS. The server keeps the originals for clients that need them.

On the docs build, the median build time grew from 177 to 204 ms. Both sets of variants added about 501 KB on disk. Since the docs CDN already compresses those assets, I left this option off there. The [compression guide](/docs/deployment/configuration) explains what to deploy and how the server chooses a file.

## Where HTTP/2 fits

The public site already spoke HTTP/2 to my browser through Cloudflare. Bun added HTTP/2 support to `Bun.serve()` in 1.4.1, and the Bun 1.5 announcement covers it alongside the newer changes.

The new RBSSR option is useful when the application terminates TLS itself. I tested one HTTPS listener with clients requesting HTTP/2 and HTTP/1.1. Both negotiated the requested protocol and decoded the same gzip JSON. If you serve traffic directly, the [HTTPS deployment example](/docs/deployment/bun-deployment) shows how to mount the certificate and key.

## The clearest runtime gain was image resizing

I also sent the same synthetic 960 × 480 PNG through the existing [image optimizer](/docs/styling/images) at a width of 320 pixels. Here are the warm median response times on the same Mac.

| Output | Bun 1.4.5 | Bun 1.5.0 |
|---|---:|---:|
| JPEG | 2.38 ms | 1.59 ms |
| PNG | 8.26 ms | 2.87 ms |
| WebP | 5.02 ms | 2.57 ms |
| AVIF | 11.54 ms | 10.99 ms |

PNG was the biggest latency win, but its output grew by 17.2%. The first AVIF request also took longer. I'd run the same comparison with real photos on the deployment machine before changing quality settings.

## Try it on your own page

From the [v0.7.0 source tree](https://github.com/react-formation/react-bun-ssr/tree/v0.7.0), run `bun scripts/bench-ssr.ts` and repeat with `--gzip`. Use `bun scripts/bench-images.ts` for the image comparison. To test a different server runtime while keeping the benchmark client fixed, set `BENCH_BUN` to the absolute path of the other Bun executable.

The [full results](https://github.com/react-formation/react-bun-ssr/blob/v0.7.0/docs/features/RBSSR-bun-1-5/results.md) include CPU time, memory use and run-to-run variation.

For your own app, start with a single public route. Hold back the slowest loader, open the page and see what you can read before the loader finishes. That's the check that caught those ten bytes.
