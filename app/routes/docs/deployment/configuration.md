---
title: Deployment Configuration for Bun React SSR Apps
navTitle: Configuration
description: Configure react-bun-ssr deployment settings for headers, ports, public paths, server bytecode behavior, and Bun production runtime defaults.
section: Deployment
order: 2
kind: reference
tags: config,headers,bytecode
---

# Configuration

`rbssr.config.ts` is the operational control surface for the framework.

## Example

```ts
import { defineConfig } from "react-bun-ssr";

export default defineConfig({
  port: 3000,
  headers: [
    {
      source: "/api/**",
      headers: {
        "x-frame-options": "DENY",
      },
    },
  ],
  serverBytecode: true,
});
```

## Important settings

- `headers` for path-based response headers
- `serverBytecode` to enable or disable Bun bytecode for server bundles
- `mode`, `port`, and directory overrides

## Cache policy defaults

Production static assets receive cache headers automatically. User header rules override framework defaults.
Set a header value to `null` when you want to remove a framework default for a specific path, such as dropping `cache-control` from `/sitemap.xml`.

## Production compression

Available in `react-bun-ssr` 0.7.0 and later. See [Bun 1.5 and RBSSR](/blog/bun-1-5-streaming-compression) for measurements of transfer size, time to the first decoded HTML and CPU cost.

Compression is off by default. Choose exact public paths for live gzip and enable static precompression independently. This example assumes the app has a public documentation page and a public catalog endpoint.

```ts
import { defineConfig } from "react-bun-ssr";

export default defineConfig({
  compression: {
    paths: ["/docs", "/api/catalog"],
    precompress: true,
  },
});
```

Only opt in paths that never combine secrets with user input. Check loader data, reflected values, tokens and response headers before adding a route. The listener skips query strings, cookies, authorization headers, private or no-store responses, Set-Cookie, ranges, internal streams and already encoded bodies. Public HTML and JSON can use gzip. Known bodies below 1 KiB prefer identity. The server varies on Accept-Encoding and retains no-transform. See [streaming behavior](/docs/rendering/streaming-deferred).

With `precompress`, the production build writes smaller Brotli and gzip versions of hashed JS and CSS to `dist/precompressed`. Deploy the entire dist directory from one build, including the manifest. The listener selects an available representation, retains the original MIME type and falls back to the original when acceptable. Clients that reject every available encoding receive 406. Range requests use the original file. Public assets and development output stay unchanged.

These options apply to the production listener. An embedded `createServer().fetch` keeps its original response contract. To roll back, remove the options, rebuild and restart. If a proxy already compresses static assets, you can leave precompression disabled.

## Related APIs

- [`defineConfig`](/docs/api/react-bun-ssr)
- [`FrameworkConfig`](/docs/api/react-bun-ssr)
- [`ResponseHeaderRule`](/docs/api/react-bun-ssr)

## Next step

Use [Troubleshooting](/docs/deployment/troubleshooting) when a deploy does not behave like local validation.
