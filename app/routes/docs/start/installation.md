---
title: Installing react-bun-ssr for Bun React Apps
navTitle: Installation
description: Install Bun, scaffold react-bun-ssr, prepare a project directory, and boot a minimal Bun-first React SSR app with the framework defaults.
section: Start
order: 2
kind: guide
tags: install,bun,setup
---

# Installation

This page gets a fresh `Task Tracker` workspace to the point where you can start writing route files.

## Minimal setup

```bash
bun --version
mkdir task-tracker
cd task-tracker
bunx --package react-bun-ssr rbssr init
bun install
bun run dev
```

Open `http://127.0.0.1:3000` after the dev server starts.

`bunx` downloads and runs the `rbssr` CLI for this command. The initializer adds `react-bun-ssr` to your new app's dependencies; `bun install` then installs it locally so the generated `rbssr` scripts can run.

## What `rbssr init` gives you

- `package.json` with Bun scripts and runtime dependencies
- `tsconfig.json` with Bun-friendly TypeScript defaults
- `.gitignore` with starter ignore rules
- `app/root.tsx` as the document shell
- `app/root.module.css` with default starter styling
- `app/routes/` for file-based pages and APIs
- `app/public/` for static assets
- `rbssr.config.ts` for runtime configuration

## First files to verify

```text
package.json
tsconfig.json
.gitignore
app/
  root.tsx
  root.module.css
  routes/
    index.tsx
    api/
      health.ts
  middleware.ts
  public/
    favicon.svg
rbssr.config.ts
```

## Rules

- Bun `>= 1.3.14` is the baseline. CI and Docker use [Bun 1.5.0](https://bun.sh/blog/bun-v1.5). Match your build and production runtimes when testing [delivery options](/docs/deployment/bun-deployment).
- The framework expects Bun for dev, build, and production runtime.
- Keep browser-hydrated route UI modules client-safe.
- Put Bun-only code in `*.server.ts` or `*.server.tsx` route companions and server-only route files.

## Related APIs

- [`defineConfig`](/docs/api/react-bun-ssr)
- [`FrameworkConfig`](/docs/api/react-bun-ssr)

## Next step

Build the first real page in [Quick Start](/docs/start/quick-start).
