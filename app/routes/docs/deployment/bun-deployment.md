---
title: Deploying React SSR Apps on Bun with react-bun-ssr
navTitle: Bun Deployment
description: Deploy react-bun-ssr apps on Bun with production build output, server startup, public assets, and a small runtime surface without a Node adapter.
section: Deployment
order: 1
kind: guide
tags: deploy,bun,fly,production
---

# Bun Deployment

Production deployment is straightforward because the framework only targets Bun.

## Minimal flow

```bash
bun install
bun run build
bun run start
```

For Fly.io or similar container-based targets, build the app first and start the production server entry inside Bun.

If you want the Bun-to-framework runtime mapping behind that deployment model, see [Bun Runtime APIs](/docs/api/bun-runtime-apis).

## Recommended checklist

- confirm `dist/manifest.json` exists
- verify your static assets are present in `dist/client`
- keep `Bun.version` aligned between local validation and deployment image
- decide whether `serverBytecode` should be enabled or disabled for your environment

## Direct HTTPS and HTTP/2

RBSSR 0.7.0 adds direct HTTPS and HTTP/2. The project tests builds and production delivery on [Bun 1.5.0](https://bun.sh/blog/bun-v1.5). The package baseline remains Bun 1.3.14. Use the tested runtime for [compression](/docs/deployment/configuration). For deployments with a TLS-terminating proxy, keep the default HTTP listener unless your proxy also requires HTTPS to the origin.

For direct HTTPS, mount the certificate and key at runtime and configure their file paths. This example uses a non-privileged port.

```ts
import { defineConfig } from "react-bun-ssr";

export default defineConfig({
  port: 8443,
  tls: { key: "/run/secrets/server.key", cert: "/run/secrets/server.crt" },
  http2: true,
});
```

Use absolute paths or paths relative to the project root. Keep private keys outside public and build directories, source control and container build contexts. Restrict key access to the server account. Restart the production listener after rotation. Missing or invalid credentials stop startup.

HTTP/2 requires TLS and Bun 1.4.1 or later. Clients negotiate HTTP/2 or HTTP/1.1 on the same port. Omit `http2` for HTTPS over HTTP/1.1 alone. The development server keeps its existing WebSocket transport. Verify the protocol with `curl --http2 -I https://your-host:8443/` and repeat with `--http1.1`. Restore external TLS termination before reverting a public listener to plaintext.

## Related APIs

- [`startHttpServer`](/docs/api/react-bun-ssr)
- [`FrameworkConfig`](/docs/api/react-bun-ssr)

## Next step

Tune runtime behavior in [Configuration](/docs/deployment/configuration).
