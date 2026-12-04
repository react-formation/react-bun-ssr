---
title: rbssr CLI Reference for Bun React SSR Projects
navTitle: CLI
description: Use rbssr CLI commands to initialize, develop, typecheck, build, start, and preview Bun-native React SSR projects with react-bun-ssr.
section: Tooling
order: 2
kind: reference
tags: cli,rbssr,commands
---

# CLI

The `rbssr` CLI is intentionally small. Each command maps directly to a framework lifecycle step. To scaffold an app without installing the CLI globally, run it through `bunx`:

```bash
bunx --package react-bun-ssr rbssr init
bun install
```

The initializer adds `react-bun-ssr` to the new app's dependencies. After `bun install`, the app's scripts can use its local `rbssr` executable.

## Commands

```bash
rbssr init
rbssr dev
rbssr build
rbssr start
```

## What they do

- `init` scaffolds a runnable starter app in the current directory.
- `dev` starts the Bun dev launcher, hot child, WebSocket reload channel, and browser bundle watch.
- `build` creates `dist/`.
- `start` runs the built app in production mode.

## Rules

- Run `init` in an empty directory unless you intentionally want to merge into existing files.
- `build` expects route scanning and client entry generation to succeed first.
- `start` should point at built assets, not live source files.

## Related APIs

- [`FrameworkConfig`](/docs/api/react-bun-ssr)
- [`defineConfig`](/docs/api/react-bun-ssr)

## Next step

Add confidence with the testing approach in [Testing](/docs/tooling/testing).
