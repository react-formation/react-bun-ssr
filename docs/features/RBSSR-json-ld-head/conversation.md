# RBSSR-json-ld-head — Conversation

## Timeline

| Date / timezone | Type | Entry |
| --- | --- | --- |
| 2026-12-10 Europe/Paris | Intake / authorization | 1 — Direct upstream fix |
| 2026-12-10 Europe/Paris | Release authorization | 2 — Commit, push and minor npm release |

## Entry 1 — Direct upstream fix

The user requested: “use the /Users/react-formation/code/my-app/docs/promptFromFeature/prompt.md to create a fix diretcly in RBSSR. Update documentation if necessary”. This authorizes proposal followed by implementation of the JSON-LD head warning discussed in this conversation. Status: actionable; no open question. Effect: AC-01–04; framework source, regression tests and relevant documentation. Publishing is not included. Next owner: main session implements [plan](plan.md).

## Entry 2 — Commit, push and minor npm release

The user requested: “Commit and push the fix, and create a new minor version on npm”. Status: actionable. This extends authorization to committing and pushing the implementation and publishing stable 0.6.0 (npm latest was 0.5.1). The existing release workflow derives package.version from the v0.6.0 Git tag and publishes through GitHub OIDC; no manual manifest bump is needed. Normal main-branch CI/deployment automation can run on push. Next owner: main session verifies the commit, pushes main and the release tag, and observes npm publication.
