# Analysis of the supplied feature prompt

**Reviewed/adapted:** 2026-12-07.
**Source:** `/Users/react-formation/Downloads/promptFromFeature.md`.
**SHA-256:** `66136989c4dc30935691e3e9346d3153af31731ad95ca8d8570518355232ae86`.

The supplied file bundles 21 Markdown documents behind `Source:` markers. It describes a planning
workflow followed by a separate implementation session. This directory preserves all 21 named paths
as separate, adapted files. The [README](README.md) provides the entry point; this analysis explains
the adaptations. The original Downloads file is unchanged.

## Practices retained

- Separate business context, investigation, ordered execution, decisions, conversation and actual results.
- Read evidence and trace existing behavior before designing a change; inspect shared consumers.
- Preserve supplied acceptance criteria with stable IDs; map them to steps and proof.
- Distinguish facts, inferences and open questions; keep source dates, revisions and access limits.
- Assign unresolved items and risks explicit owners and impacts. Surface contradictory sources.
- Use dependency waves, file ownership, observable completion and risk-based verification.
- Record material scope/permission exchanges as they occur; retain the agreed baseline and log deviations.
- Review proposal consistency and implementation defects; report unavailable evidence honestly.
- Use inline diagrams when useful and avoid copying canonical specifications into every ticket.

## Project-specific adaptations

| Source assumption                               | TavernRadar adaptation                                                                             | Evidence / reason                                                                     |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Frontend-only tickets                           | Include SSR, domain, SQL, ingestion and operations boundaries when affected                        | [Architecture](../architecture.md), root AGENTS ownership                             |
| Jira/Confluence/GitLab required                 | Repository/GitHub first; other supplied sources conditional                                        | Existing GitHub repo and CI; tools vary by session                                    |
| Missing ticket key or ACs means stop            | Use a labeled local ID; propose explicitly inferred ACs for a clear goal                           | Local work must remain possible without inventing a remote issue or user requirements |
| Every plan/shared change requires new approval  | Honor planning-only scope and existing implementation permission; gate material unresolved choices | Current user authorization and root instructions                                      |
| Vitest/Testing Library/MSW/stylelint            | Use actual Bun tests, PostgreSQL integration, Playwright/axe and Biome                             | `package.json`, tests and CI                                                          |
| Translation extract/compile pipeline            | Update and verify EN/FR dictionaries                                                               | `app/domain/i18n.ts`; no such compilation script exists                               |
| Figma required for UI                           | Supplied design when relevant; otherwise established repository tokens/patterns                    | [Design system](../design-system.md)                                                  |
| No page smoke tests                             | Preserve critical SSR/health/deployment smoke; choose added coverage by risk                       | Existing CI/deployment checks                                                         |
| Fixed named model tiers and automatic subagents | Use session settings; delegation/overrides only when explicitly authorized                         | Session capabilities and authorization are authoritative                              |
| ADR for every dependency/integration            | Only consequential, non-obvious choices with real alternatives                                     | Installed [domain-modeling skill](../../.agents/skills/domain-modeling/SKILL.md)      |
| Preserve and supersede old accepted ADR files   | Replace obsolete records after adoption, with prior revision referenced and history in Git         | Installed skill's ADR format; active docs describe current guidance                   |
| Every ticket directly under docs                | Put future feature folders under `docs/features/<FEATURE-ID>/`                                     | Keeps canonical specs, workflow and execution records distinguishable                 |

The ADR policy is an explicit adaptation, not a claim that the source prompt used that policy.
No historical ADR or approval was fabricated to introduce this workflow. Optional files are created
only when justified; `done.md` starts at implementation, not proposal generation.

## Documentation alignment

The [documentation index](../README.md) defines document ownership and evidence conventions.
Root agent instructions and roadmap link this workflow conditionally. Product stories gain stable
acceptance IDs without a retrospective completion claim. Architecture, security and design docs
distinguish implemented boundaries from future hardening/advertising requirements.

## Limitations

This is a repository-adapted workflow, not a tested guarantee of agent behavior. No feature ticket
was executed merely by splitting the prompt. No external tracker, model service, infrastructure,
catalog permission or commercial launch approval was obtained by this documentation change.
Templates deliberately contain placeholders; actual feature proposals must replace them and verify links.
