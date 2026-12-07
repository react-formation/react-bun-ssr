# TR-rbssr-document-language — Locale-aware document language

**Status:** Reviewed proposal; implementation authorized by the user · **Date:** 2026-12-07 · **Owner:** framework maintainer

## Problem and scope

Applications need the outer document language to match their content before JavaScript runs. Both RBSSR renderers currently emit English. This work adds a typed request-derived application API, consistent SSR/hydration/navigation behavior, focused tests and an EN/FR guide. Locale selection stays in application code.

No TavernRadar changes, installed-package patches, HTML rewriting, release, deployment, dependency additions or unrelated refactoring are authorized. The local framework manifest is 0.3.2; the user's report concerns installed RBSSR 0.5.0. These are separate version facts.

## Acceptance criteria

| ID | Criterion (user supplied) | Step / proof |
| --- | --- | --- |
| AC-01 | An example app produces `<html lang="fr">` for a French request and `<html lang="en">` for an English request, before JavaScript runs. | 1–3; HTTP fixture and browser |
| AC-02 | Both document-rendering paths behave consistently. | 1–2; renderer regression tests |
| AC-03 | Concurrent requests retain their own language. | 1–2; overlapping HTTP requests |
| AC-04 | Hydration produces no mismatches, and client navigation updates document language. | 1–3; Playwright hydration, soft navigation and history |
| AC-05 | Existing applications retain their default behavior. | 1–3; default-English regression and repository checks |

Additional user requirements: safely escape attributes, reuse existing ownership, keep request state isolated, document the API, run relevant tests and nearest required checks. Accessibility focus is the main page language (RGAA 8.3); this patch is not a full accessibility audit. A diagram adds no value to this linear metadata flow.

## Sources

All read on 2026-12-07. Repository sources refer to baseline `aa0a1caa3e9b420e2b9ef146bffce1a42fe6832f` unless noted.

| ID | Source | Authority / access |
| --- | --- | --- |
| S1 | Current user request and supplied skill | Requirements and implementation authorization; Read |
| S2 | [AGENTS.md](../../../AGENTS.md), `/Users/react-formation/.codex/RTK.md` | Repository rules; Read |
| S3 | `/Users/react-formation/code/tavernradar/docs/promptFromFeature/prompt.md` and linked workflow instructions/templates | Requested proposal workflow; Read, applied within framework-only scope |
| S4 | [render.tsx](../../../framework/runtime/render.tsx), [document-projection.tsx](../../../framework/runtime/document-projection.tsx), [types.ts](../../../framework/runtime/types.ts) | SSR and request metadata implementation; Read |
| S5 | [request-executor.ts](../../../framework/runtime/request-executor.ts), [client-runtime.tsx](../../../framework/runtime/client-runtime.tsx), [route-wire-protocol.ts](../../../framework/runtime/route-wire-protocol.ts), [module-loader.ts](../../../framework/runtime/module-loader.ts) | Request, companion, hydration and transition contracts; Read relevant paths |
| S6 | [SSR/hydration](../../../app/routes/docs/rendering/ssr-hydration.md), [head/meta](../../../app/routes/docs/rendering/head-meta.md), [middleware](../../../app/routes/docs/routing/middleware.md), [README](../../../README.md), [package.json](../../../package.json) | Canonical framework guides and commands; Read |
| S7 | [server-html tests](../../../tests/framework/integration/server-html.test.ts), [document-head tests](../../../tests/framework/unit/document-head.test.ts), [transition E2E](../../../tests/framework/e2e/transitions.e2e.ts), [Playwright config](../../../playwright.config.ts) | Existing verification seams; Read |
| S8 | [Official i18next API](https://www.i18next.com/overview/api), read from [upstream source](https://raw.githubusercontent.com/i18next/i18next-gitbook/master/overview/api.md) | Instance creation, awaited initialization and `resolvedLanguage` contract; relevant sections read on 2026-12-07 for the follow-up example |

`docs/README.md`, `PROGRESS.md` and a project glossary do not exist in this framework checkout. Existing TavernRadar-scoped ADRs do not govern a new framework metadata API. No external account or production environment is needed.

[Plan](plan.md) · [Conversation](conversation.md)
