# TR-rbssr-document-language — Conversation log

## Timeline

| Date / timezone | Type | Entry |
| --- | --- | --- |
| 2026-12-07 Europe/Paris | Intake / authorization | 1 — Framework fix and proposal workflow |
| 2026-12-07 Europe/Paris | Scope / authorization | 2 — Documentation, push and npm release |
| 2026-12-07 Europe/Paris | Documentation requirement | 3 — i18next example |

## Entry 1 — Framework fix and proposal workflow

- **Participants:** user and main coding session.
- **Observed request:** use `plan-tavernradar-feature`; reproduce and fix locale-aware document language in RBSSR; add tests and an EN/FR API example; inspect rendering/hydration/navigation first; do not change TavernRadar or publish a release.
- **Status:** actionable; implementation explicitly authorized in the request.
- **Effect:** AC-01–AC-05 and all steps in [plan](plan.md); no extra blanket approval is required by the workflow.
- **Next owner:** main session implements and verifies within the framework checkout.

## Entry 2 — Documentation, push and npm release

- **Participants:** user and main coding session.
- **Observed request:** "update the documentation and llms.txt if necessary then push and create a new version on npm".
- **Status:** actionable; supersedes Entry 1's exclusion of publishing for this follow-up. TavernRadar edits remain excluded.
- **Effect:** update release-facing docs, commit/push this framework fix, and publish the next npm patch release using the repository's tag-triggered trusted-publishing workflow. npm latest was inspected as 0.5.0; 0.5.1 is the selected release version.
- **Next owner:** main session verifies the packaged consumer, pushes scoped changes, and observes release publication.

## Entry 3 — i18next example

- **Observed request:** "Make sure to show an exemple in the doc with i18next".
- **Status:** actionable; add an application-owned i18next example while retaining the authorized push/release work.
- **Effect:** document per-request instance initialization, resolved-language loader data, SSR/hydration consistency, EN/FR content and soft navigation. No framework dependency is added. The v0.5.1 tag was already pushed before this request; the example follows in a documentation commit without replacing the release tag.
- **Next owner:** main session checks the example with the published package, regenerates docs, and pushes the documentation follow-up.
