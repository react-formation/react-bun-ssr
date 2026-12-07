# Domain modeling rules and scenarios

This is the practical companion to [ADR 0003](../adr/0003-domain-driven-design-rules.md). It explains how to apply DDD without turning every schema table into a class or aggregate.

## Model from decisions

Start with a scenario and ask:

1. What decision must the system make?
2. Which domain facts does that decision rely on, and where did they come from?
3. What must always be true before and after the operation?
4. Which actor owns changing each fact?
5. Which vocabulary do users, publishers and operators use, and where do those vocabularies differ?

Record an invariant in the narrowest owner that can protect all writers. Use a domain rule for meaning, application workflow for coordination and authorization, and PostgreSQL constraints for durable cross-writer safety. These owners can all reinforce one invariant without duplicating unrelated checks.

## Tactical pattern selection

| Pattern        | Use when                                                                       | Avoid when                                                   |
| -------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Entity         | Identity and lifecycle continuity matter                                       | A row has no behavior or stable identity need                |
| Value object   | Validity/equality depend on a small value set, e.g. amount plus currency       | It only renames one primitive with no invariant              |
| Aggregate      | A root must protect atomic consistency across child state                      | The graph is large, read-only, or rows change independently  |
| Repository     | Domain/application needs a cohesive persistence capability around an aggregate | It mirrors every table/query or only hides SQL syntax        |
| Domain service | A domain decision has no natural entity/value owner                            | It is a generic utility or application workflow coordinator  |
| Domain event   | A meaningful committed change has independent consumers                        | A direct call is clearer and no durable decoupling is needed |

No pattern is required simply because DDD names it.

## Scenario checks

- Two records share a title but differ in language: likely separate editions; title similarity alone cannot merge them.
- A PDF and Foundry package cover the same adventure: related formats/adaptations may be connected, but their offer prices are not interchangeable.
- A seller price is unknown: preserve unknown; do not infer a price from a bundle's advertised total or a third-party page.
- A feed omits an item after timeout: do not infer removal; only a complete successful snapshot can mark disappearance.
- An operator corrects a title: later import may update source-owned facts, but must not overwrite the manual override.
- A publisher explicitly identifies its alternate storefront listing: preserve the evidence and link listings according to the proven relationship; do not infer universal cross-platform identity from that single pattern.

## Vocabulary change protocol

When a term is ambiguous, compare its uses in `GLOSSARY.md`, schema, adapters, UI and tests. If the code and language conflict, state the discrepancy rather than silently choosing. Resolve the meaning, update the glossary without implementation detail, update specs/schema/code as needed, and record a numbered ADR only for a costly or surprising tradeoff.

Use [the domain-modeling skill](../../.agents/skills/domain-modeling/SKILL.md) for active vocabulary work and [codebase-design](../../.agents/skills/codebase-design/SKILL.md) plus [DEEPENING.md](../../.agents/skills/codebase-design/DEEPENING.md) when the model's module seam is in question.
