# Plan a TavernRadar feature

Use the [input template](templates/input.md) to provide the goal, any existing identifier and sources.
Prepare a proposal another engineer can review and implement without relying on chat history.

## Scope

In **planning-only** mode, change feature documentation only. Keep application code, dependencies,
external services and Git history untouched. Read connected sources without modifying them.
If the user has also authorized implementation, finish the proposal first, then continue with the
unblocked work under [authorization rules](approvals.md); a second blanket approval is unnecessary.

## Sequence

Read each linked instruction before carrying out its step.

1. Read [project rules](project-rules.md) and perform [intake](asking-questions.md#checkpoint-1-intake).
2. [Gather sources](gather-sources.md), recording evidence and access limitations.
3. [Investigate the codebase](investigate-codebase.md); resolve material gaps at
   [checkpoint 2](asking-questions.md#checkpoint-2-after-investigation).
4. [Write separate feature files](write-files.md). Consult [diagrams](diagrams.md) and
   [authorization](approvals.md) where applicable.
5. [Review the proposal](review.md) and repair inconsistencies.
6. [Hand off](handoff.md). Stop after a planning-only request; otherwise continue authorized
   implementation using [implementation guidance](implementation.md).

Completion means each requirement has a stable acceptance criterion, an implementation step and
a verification method, or an explicit blocker with an owner. Proposed requirements stay labeled as proposals.

[Model selection](model-selection.md) and [subagents](subagents.md) are conditional guidance;
this workflow does not itself authorize model changes or delegation.
