# Feature planning workflow

Turn a feature request into an evidence-based proposal, then use that proposal during authorized implementation.
Adapted for TavernRadar from `promptFromFeature.md`; see [analysis and provenance](analysis.md).

## Start here

1. Copy [the input template](templates/input.md) into a session at the repository root.
2. The agent follows [prompt.md](prompt.md), reading supporting instructions at the relevant step.
3. Proposal documents go in `docs/features/<FEATURE-ID>/`. These templates are reusable instructions,
   not an approved feature or a record of completed work.
4. A planning-only request ends with the proposal. When implementation is authorized, continue with
   [implementation.md](implementation.md) and create the implementation journal at that point.

## Workflow files

| File                                              | Read when                                                   |
| ------------------------------------------------- | ----------------------------------------------------------- |
| [Project rules](project-rules.md)                 | Starting the task                                           |
| [Questions and conversation](asking-questions.md) | Taking intake, resolving gaps, recording material exchanges |
| [Source gathering](gather-sources.md)             | Collecting requirements and evidence                        |
| [Code investigation](investigate-codebase.md)     | Tracing current behavior and affected consumers             |
| [Writing files](write-files.md)                   | Preparing proposal documents and deciding which are needed  |
| [Diagrams](diagrams.md)                           | A journey, boundary or dependency benefits from a diagram   |
| [Authorization](approvals.md)                     | A real decision or permission affects what can proceed      |
| [Proposal review](review.md)                      | Checking the proposal before handoff                        |
| [Handoff](handoff.md)                             | Reporting the proposal or implementation outcome            |
| [Implementation](implementation.md)               | Executing an authorized plan and collecting proof           |
| [Code review](code-review.md)                     | Reviewing step changes and the complete feature diff        |
| [Model selection](model-selection.md)             | Considering a permitted model override                      |
| [Subagents](subagents.md)                         | Delegation has been explicitly authorized                   |

## Templates

[Input](templates/input.md) · [Context](templates/context.md) ·
[Clarification](templates/clarification.md) · [Plan](templates/plan.md) ·
[Decision record](templates/ADR.md) · [Conversation](templates/conversation.md) ·
[Implementation journal](templates/done.md)

Canonical product and engineering specifications remain in the [documentation index](../README.md).
Link to those specifications rather than copying them into every feature folder.
