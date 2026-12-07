# TR-rbssr-document-language — Implementation journal

**Baseline:** `aa0a1caa3e9b420e2b9ef146bffce1a42fe6832f` · **Executor:** main session · **Environment:** Bun 1.4.5

The user's request authorizes implementation under the [reviewed plan](plan.md), excluding release and TavernRadar changes. Existing unrelated skill files and documentation remain untouched.

## Step 1 — Reproduce (wave 1 / difficulty 2)

Passed the reproduction checkpoint: `bun test tests/framework/integration/server-html.test.ts -t 'document language'` failed at the expected French HTML assertion (0 pass, 1 fail). The actual response was HTTP 200 with `<html lang="en">`. No JavaScript runs in this HTTP fixture.

Tracing confirmed literal English in both renderers, request-owned document projection, hydration scoped to `#rbssr-root`, and no language update in transition commit. No instrumentation or speculative hypotheses are needed for this directly demonstrated missing mechanism. Existing unconfigured applications are expected to keep English.

## Step 2 — Framework API and regressions (wave 2 / difficulty 3)

**Status:** done, main session. Added the synchronous `documentLang: DocumentLangFn` module export (including server companions) with the existing head context type. Document projection resolves root/layout/page precedence once, trims nonblank strings, defaults to English, and copies the resolved value to server/client payloads. React and `Bun.escapeHTML` escape their respective SSR paths. Hydration and committed transitions assign the DOM `lang` property from the payload without browser re-evaluation. There is no shared mutable language state.

The focused unit regressions first failed on French/escaping and absent callback execution (9 pass, 3 fail), then passed after implementation. Expanded HTTP proof overlaps 12 alternating EN/FR document and transition journeys with async loaders, exercises a typed server companion, and verifies default, caught, error and unmatched-page languages. Final focused run: `bun test tests/framework/unit/document-head.test.ts tests/framework/unit/document-projection.test.tsx tests/framework/integration/server-html.test.ts` — 15 pass, 0 fail, 198 assertions.

## Step 3 — Browser and documentation (wave 3 / difficulty 3)

**Status:** done, main session. Added an EN/FR/default fixture and Playwright journey. Documented root URL and loader/cookie examples, inheritance/default behavior, synchronous data requirements and null error data. Corrected the existing guide's nested `<html>/<body>` example to reflect framework ownership. Regenerated API pages, docs manifest and search index using their scripts. The required build also regenerated unrelated sitemap date changes; restored that incidental output to preserve scope.

Browser command: `bunx playwright test tests/framework/e2e/transitions.e2e.ts --grep 'preserves SSR language' --workers=1` — 1 passed in Chromium against the dev runtime. Raw HTTP was French/English before JS; a working React button established hydration; console/page errors stayed empty; soft navigation and back/forward updated language; a window probe persisted through the full journey, proving no document reload; an unset destination reset to English.

## Files changed

- Runtime: [types.ts](../../../framework/runtime/types.ts), [index.ts](../../../framework/runtime/index.ts), [route-api.ts](../../../framework/runtime/route-api.ts), [module-loader.ts](../../../framework/runtime/module-loader.ts), [document-projection.tsx](../../../framework/runtime/document-projection.tsx), [render.tsx](../../../framework/runtime/render.tsx), [client-runtime.tsx](../../../framework/runtime/client-runtime.tsx).
- Regression tests: [document-head.test.ts](../../../tests/framework/unit/document-head.test.ts), [document-projection.test.tsx](../../../tests/framework/unit/document-projection.test.tsx), [server-html.test.ts](../../../tests/framework/integration/server-html.test.ts), [transitions.e2e.ts](../../../tests/framework/e2e/transitions.e2e.ts).
- New browser fixtures: [locale page](../../../app/routes/framework-test/language/[locale].tsx), [server companion](../../../app/routes/framework-test/language/[locale].server.ts).
- Authored docs: [head-meta.md](../../../app/routes/docs/rendering/head-meta.md), [ssr-hydration.md](../../../app/routes/docs/rendering/ssr-hydration.md), [file-based-routing.md](../../../app/routes/docs/routing/file-based-routing.md).
- Generator and generated artifacts: [generate-api-docs.ts](../../../scripts/generate-api-docs.ts), [root API](../../../app/routes/docs/api/react-bun-ssr.md), [route API](../../../app/routes/docs/api/react-bun-ssr-route.md), [docs-manifest.json](../../../app/routes/docs/docs-manifest.json), [search-index.json](../../../app/routes/docs/search-index.json).
- Workflow documents: [context](context.md), [plan](plan.md), [conversation](conversation.md), this journal.

## Combined verification

All checks below ran on 2026-12-07:

| Check | Result |
| --- | --- |
| Focused Bun tests above | 15 passed |
| Focused Chromium Playwright journey above | 1 passed |
| `bun test` | 229 passed, 1 opt-in package smoke test skipped, 0 failed |
| `bun run typecheck` | Passed |
| `bun run docs:check` | Passed after correcting newly added links to match the checker's page-only link convention |
| `bun run docs:build` | Passed; production client/server artifacts built |
| `git diff --check` | Passed |

The initial docs check rejected fragment links as broken slugs. Replaced only the new links with page links and regenerated docs; no checker changes were needed. No other material deviations or unresolved failures remain. No new framework files or dependencies required a package refresh.

## Final acceptance evidence

| AC | Result / evidence | Missing proof |
| --- | --- | --- |
| AC-01 | Pass: HTTP fixture and browser request assertions establish EN/FR HTML before JS | None |
| AC-02 | Pass: parameterized string/stream document tests cover default, EN/FR and attribute injection characters | None |
| AC-03 | Pass: 12 overlapping mixed-language HTTP and transition journeys; state lives in each projection | None |
| AC-04 | Pass: Chromium hydration (interactive React state, no errors), soft navigation, history and default reset | Other browser engines not exercised |
| AC-05 | Pass: default-English tests, full Bun suite, typecheck, docs check and production build | Opt-in installed-package smoke was not run |

## Final review and handoff

Main-session review covered the complete task diff and new fixture/proposal files against baseline `aa0a1ca`, including public exports, companion validation, request ownership, both renderers, payload transport, client projection, hydration and transition consumers, escaping and default compatibility. **No major issues found.** No independent review was performed because delegation was not authorized; no new ADR was warranted.

All planned ACs have evidence. Applications remain responsible for selecting valid language tags and providing settled request data; this API does not detect locales or translate content. RGAA 8.3 document language is addressed, without claiming a full accessibility audit. Browser proof covers Chromium in development; production compilation passed. The optional packed-package smoke test and additional browsers remain unverified. No release, deployment or TavernRadar changes were made.

## 2026-12-07 follow-up — Release preparation

The user's [follow-up authorization](conversation.md) permits documentation updates, pushing and npm publishing. Added `documentLang` guidance and an EN/FR example to `README.md` and `app/public/llms.txt`, plus the 0.5.1 changelog entry. The repository's tag-triggered `.github/workflows/release.yml` owns version rewriting and trusted npm publication; npm latest was verified as 0.5.0 and remote tag v0.5.1 was absent.

Additional verification: `bun run test:consumer` passed (1 test, 15 assertions), covering a packed and installed package, initialization, typechecking, production build and running HTTP endpoints. This resolves the earlier unverified packed-package smoke limitation. After documentation updates, regenerated search/API/manifest artifacts and reran `bun run docs:check` and `bun run docs:build`; both passed. `git diff --check` passed. No runtime changes followed the previously successful 229-test suite, typecheck or Chromium journey.

Release sequence: commit and push only this task's files to main, observe CI, then tag the tested commit v0.5.1 and observe npm publication. Existing unrelated workspace changes are excluded. Publication outcome will be reported after the remote workflow and npm registry have been checked. The earlier no-release statement records the initial implementation handoff, before the user expanded authorization.

## 2026-12-07 follow-up — i18next documentation and release execution

Pushed implementation/release-preparation commit `11182b80ebbeaa9f761526e594c37a604e739f22` to main. [CI run 47851983624](https://github.com/react-formation/react-bun-ssr/actions/runs/47851983624) passed all jobs, including the full E2E suite and packaged consumer. Tagged that tested commit v0.5.1. [Release run 47852407360](https://github.com/react-formation/react-bun-ssr/actions/runs/47852407360) succeeded: npm accepted `react-bun-ssr@0.5.1` with signed provenance and reported package processing before registry availability. Registry visibility is being checked separately from workflow success; the tag is preserved.

The user's additional i18next requirement arrived after the release tag push. Added a complete application route/server-companion example to the document-language guide and a pointer in `llms.txt`. It creates an instance in each loader, awaits `init`, returns `resolvedLanguage` and translated strings, and reads the language in `documentLang`. Links use RBSSR soft navigation; translated strings stay serialized for hydration. No repository dependency or framework integration was added.

Validated the exact Markdown code blocks in a disposable app using i18next from npm and a packed copy of the framework source. Typechecking passed, as did 12 concurrent EN/FR SSR and transition journeys asserting document language and translated headings. The first disposable harness used the wrong Bun type-library name; corrected the harness to the repository's `bun-types` setting, without altering the example. Regenerated the docs manifest and search index; docs checks and production docs build passed. Main-session review found no material issues; this documentation-only follow-up does not change the already published runtime.
