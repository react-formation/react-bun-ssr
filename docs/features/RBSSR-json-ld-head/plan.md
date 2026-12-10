# RBSSR-json-ld-head — Plan

Status: implemented and verified locally; see [journal](done.md). Date: 2026-12-10. Baseline: `1e97fdb`.

[Context and ACs](context.md)

## Authorization and current behavior

The user explicitly requested a direct RBSSR fix using this workflow. All work below is group A; no group B or C work and no unresolved decisions. Publishing and deployment are excluded. Separate clarification and ADR are omitted: ownership is clear and this is a reversible internal correction without a new architectural decision.

Fact (S2): head exports flow through moduleHeadToElements → normalizeTitleChildren → expandHeadNodes → collectHeadElements. String documents and transition payloads use collectHeadMarkup; streamed documents use the collected elements. The title branch already intentionally converts titles into strings. The generic branch uses Children.map, converting scalar script text into an array. Preserve child shape there using the existing recursive normalizer; keep array traversal and title behavior. Do not rewrite JSON or insert raw HTML in the framework. Applications still own safe JSON serialization. Existing client reconciliation behavior is outside this warning fix.

No database, authorization, locale, accessibility, theme, or visual layout changes. No glossary, ADR collection, docs/README.md, or PROGRESS.md exists in this repository; use the feature journal for completion and the authored guide as canonical documentation. The supplied workflow's TavernRadar-specific paths are adapted to the framework's actual structure.

## Ordered steps

| Step / wave | Difficulty / readiness | Paths | Dependencies | Completion / proof | Review focus |
| --- | --- | --- | --- | --- | --- |
| 1 / 1 | 2 / A | EDIT tests/framework/unit/document-head.test.ts | none | Focused regression fails on original scalar-to-array conversion | Catch actual warning and child shape, valid JSON in both document renderers, nested title and raw HTML compatibility; AC-01–03 |
| 2 / 2 | 2 / A | EDIT framework/runtime/render.tsx | step 1 | Focused test passes | Preserve scalar/array semantics without changing title ownership; AC-01–03 |
| 3 / 3 | 2 / A | EDIT app/routes/docs/rendering/head-meta.md; generated app/routes/docs/search-index.json, app/routes/docs/docs-manifest.json and app/public/sitemap.xml; NEW done.md | step 2 | Docs check/build, required Bun suite and combined diff review | Safe serialized example, no API or dependency changes; AC-04 |

Execute sequentially; no delegation. Browser interaction is not needed for this server normalization defect: real string and stream output plus warning interception exercise the responsible boundary. No new E2E is needed; no client navigation behavior changes are claimed.

## Verification

Run `bun test tests/framework/unit/document-head.test.ts` before and after the fix. Then run required `bun test`, `bun run docs:check`, and `bun run docs:build` in order. The build regenerates docs artifacts; include only changed artifacts. Record actual pass/fail/unavailable results and review the complete working diff in done.md. Completion requires AC-01–04 evidence and no unresolved introduced material defect.
