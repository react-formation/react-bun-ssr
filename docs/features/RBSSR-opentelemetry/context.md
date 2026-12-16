# RBSSR-opentelemetry — Optional lifecycle observation hooks

**Status:** Implementing · **Date:** 2026-12-16 · **Owner:** React Bun SSR maintainers

## Goal

Offer framework integrations a dependency-free way to observe complete server request lifecycles and browser navigation lifecycles. This lets applications attach OpenTelemetry without copying framework internals or adding an OpenTelemetry dependency to RBSSR.

## Acceptance criteria

These criteria translate the TavernRadar operator's explicit implementation and release request into framework behavior.

| ID | Outcome |
| --- | --- |
| AC-01 | Optional server request hooks observe static, internal, API, action, transition, HTML, redirect and error responses with bounded route identity, final status, kind and error class. An integration can wrap response streams; hook failures never change the response. |
| AC-02 | An observer can wrap `next()` in its runtime's request context across async route execution; concurrent requests cannot exchange context. |
| AC-03 | Optional browser hooks observe navigation start and terminal success, redirect, error or abort, while existing navigation behavior and `subscribeToNavigation` remain compatible. Callback exceptions do not break navigation. |
| AC-04 | Public docs explain hook contracts, disabled behavior, context lifetime, streaming, Bun compatibility and a minimal OpenTelemetry integration example. |
| AC-05 | Unit/integration tests cover response kinds, errors, early returns, application context-manager isolation, browser terminal events and throwing callbacks; docs/API artifacts and package consumer smoke match the release candidate. |

## Non-goals

RBSSR does not depend on OpenTelemetry packages, choose exporters or collect/ship telemetry by default. It does not expose raw headers, bodies, query strings, fragments, stacks or credentials as observer attributes. TavernRadar owns its collector and deployment.

## Sources

| ID | Source | Status |
| --- | --- | --- |
| S1 | User request, 2026-12-16: implement planned OpenTelemetry work, plan this RBSSR change, publish after proof | Read |
| S2 | TavernRadar `docs/features/feature-opentelemetry/opentelemetry.md` and accepted `ADR.md` | Read, local sibling repository |
| S3 | `framework/runtime/request-executor.ts`, `server.ts`, `types.ts`, `client-runtime.tsx`, `client-navigation-session.ts`; RBSSR HEAD `29fa1cc` | Read |
| S4 | RBSSR `AGENTS.md`, package scripts and release manifest | Read |

## Implementation map

Server ownership is `createRequestExecutor` around its outer `fetch` result, with the optional wrapper in `ServerRuntimeOptions` and the `FrameworkConfig.runtimeOptions` bridge that carries it through `rbssr.config.ts` and CLI start. The application runtime's context manager (such as OpenTelemetry `context.with`) scopes `next()` across async route work. Browser lifecycle belongs in `createClientNavigationSession` and the runtime singleton. Public type exports require API-doc regeneration and package smoke.
