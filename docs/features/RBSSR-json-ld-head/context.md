# RBSSR-json-ld-head — Preserve JSON-LD script children

Status: implemented and verified locally; see [journal](done.md). Date: 2026-12-10. Owner: framework maintainer.

## Problem and scope

RBSSR's recursive title normalization converts scalar script children into arrays. React warns when rendering JSON-LD supplied as normal script text. Framework consumers should be able to return a script from `head` without this framework-induced warning.

In scope: preserve child shape in head normalization, regression tests, and the head metadata guide. No dependency, public API, package version, publishing, deployment, or TavernRadar application changes.

## Acceptance criteria

All criteria are **Inference — proposed**, derived from the user's requested upstream fix.

| ID | Criterion | Proof |
| --- | --- | --- |
| AC-01 | Normal JSON-LD string children retain their string shape, render as valid JSON, and produce no React warning. | Framework document-head regression |
| AC-02 | String SSR and streamed SSR preserve the same JSON-LD values, including safely escaped script-closing input. | Both real document renderers |
| AC-03 | Existing title normalization, fragment expansion, and raw HTML script support continue working. | Existing head tests plus compatibility regression |
| AC-04 | Head documentation explains the supported JSON-LD pattern and safe serialization. | Guide, generated search index, docs checks/build |

## Sources

All read 2026-12-10; repository baseline `1e97fdb`.

| ID | Source | Authority / access |
| --- | --- | --- |
| S1 | Current user request: use `/Users/react-formation/code/my-app/docs/promptFromFeature/prompt.md` to fix RBSSR and update documentation if necessary | User authorization; Read |
| S2 | `framework/runtime/render.tsx`: normalizeTitleChildren, collectHeadElements, collectHeadMarkup, both document renderers | Current implementation; Read |
| S3 | `tests/framework/unit/document-head.test.ts`, `framework/runtime/head-reconcile.ts` | Existing contracts and downstream head consumer; Read |
| S4 | `AGENTS.md`, `package.json`, `bun.lock`, `app/routes/docs/rendering/head-meta.md` | Repository checks and canonical guide; Read |
| S5 | TavernRadar `docs/framework-findings.md` and prior focused actual-renderer reproduction in this conversation | Existing workaround and observed warning on pinned 0.5.1; Read |

No external services are needed. JSON-LD is JSON embedded in a script of type `application/ld+json`. No journey diagram is needed for this internal normalization defect.

[Plan](plan.md) · [Conversation](conversation.md)
