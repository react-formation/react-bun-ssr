# Backend architecture rules and review guide

This document expands [ADR 0002](../adr/0002-hexagonal-backend-architecture.md) into a practical guide for new backend features and incremental changes. It is normative where it restates the ADR and illustrative where it sketches code.

## Compare the common shapes

### Ports and Adapters (hexagonal)

The application core declares the capabilities it needs. Inbound adapters drive use cases; outbound adapters fulfill those needs. The useful unit is a real seam around behavior or I/O, not a layer count.

```text
HTTP / Rbssr ─┐                         ┌─ PostgreSQL adapter
Worker / CLI ─┴─> inbound adapter ─> use case ─> domain policy
                                           ├─ CatalogStore port <─ Postgres
                                           └─ SourceFeed port   <─ Feed adapter
```

### Onion / Clean

These approaches reinforce the same inward dependency rule. Onion emphasizes domain at the center; Clean commonly names entities, use cases, interface adapters and frameworks. Use those ideas when useful for ownership, but do not add `entities/`, `interactors/`, `presenters/` and `gateways/` folders if they split one cohesive module or merely rename calls.

### Layered architecture

Route → service → repository can be perfectly adequate for a simple read. It becomes problematic when the “service” is a pass-through, routes own policy, or persistence types dictate domain behavior. Keep the path simple when there is no meaningful policy or varying effect; refactor toward a use case and a seam when real requirements demand it.

## Module placement rules

| Concern                                     | Owns                                                                              | Must not own                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `app/domain`                                | Catalog vocabulary, validated types, pure rules, matching policy                  | SQL, HTTP, process env, network calls                             |
| Application use-case module                 | Workflow, decisions, port coordination, transaction intent                        | Driver-specific queries or Rbssr request objects                  |
| `app/routes/*.server.ts` and route handlers | Decode request, authorize, call use case, map result                              | Catalog matching or persistence policy                            |
| Worker entry point                          | Scheduling/configuration, source iteration, run lifecycle                         | Feed parsing policy mixed into SQL statements                     |
| PostgreSQL adapter                          | Queries, row mapping, constraints/locks implementation                            | Source-specific interpretation or user-facing response formatting |
| Source adapter                              | Fixed endpoint access, bounded fetch, pagination, parse, source-to-domain mapping | Arbitrary caller URLs, publication policy, database writes        |

The current app may use fewer directories than this table suggests. File location is a means of ownership, not a required folder taxonomy.

## Port decision checklist

Create an outbound port when at least one is true:

- The use case performs I/O or depends on a true external system.
- Production and test need different adapters.
- A dependency varies by deployment/configuration.
- The seam materially protects a security or failure boundary.

Keep the capability expressed as the simplest operation the use case needs. Example: `saveSnapshot(sourceId, records)` is often a better interface than a public `CatalogRepository` with `insertCreator`, `insertPublisher`, `findOffer`, `updateOffer`, and many table-shaped methods. Internally, the Postgres adapter may use all those statements in one transaction.

Do not introduce a port for an in-process pure helper, to mock every function, to mirror a table, or because a pattern says “all persistence uses repositories.” If the use case has exactly one local implementation and no meaningful external/security seam, an injected function or direct cohesive module can be clearer.

## Contract rules

- Ports use domain/application types and document ordering, atomicity, idempotency, boundedness and errors that callers rely on.
- Adapters translate their native structures at the edge. A source's JSON field names never become catalog language by accident; SQL row aliases do not become domain behavior.
- Validation is layered: parse untrusted transport/source input at its adapter; domain constructors/rules defend invariants; database constraints protect shared persisted state against all writers.
- Use explicit result types for expected outcomes (not found, already processed, rejected by policy). Exceptions signal unexpected failures or existing framework conventions; never return a raw driver error to a browser.
- Use case inputs carry values, not `Request`, `LoaderContext`, `SQL`, or environment globals. A use case can receive narrow capabilities as parameters or constructor dependencies.
- Avoid hidden global dependency construction inside core logic. Composition roots (server startup/worker entry) wire production adapters.

## Transaction ownership

The use case states which effects must commit together. The adapter exposes an operation that can provide that atomicity rather than exporting a raw transaction to domain code. Ingestion holds a per-source session advisory lock on a reserved connection while fetching, then opens a short transaction for the complete snapshot write. `storeRecords` requires the caller-owned transaction; the lock spans the fetch and commit so concurrent imports remain serialized without holding an open transaction during network I/O.

Schema migrations are a separate deployment concern: additive expansion precedes new readers/writers; destructive contraction requires its own safety plan. A hexagonal refactor must not weaken migration compatibility.

## Testing by seam

| Risk                                                           | Proof                                                                                               |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Pure invariant (currency, match decision, eligibility)         | Focused domain unit test                                                                            |
| Workflow branches/order and failure isolation                  | Use-case test with small in-memory/failing adapters; assert outcomes and effects, not private calls |
| SQL semantics, unique constraints, locks, transaction rollback | PostgreSQL integration test using a dedicated disposable database                                   |
| HTTP authorization, status and response headers                | Route/API integration test                                                                          |
| Public discovery and admin journey                             | Playwright/axe E2E                                                                                  |
| External source schema and permissions                         | Fixture for parsing plus a bounded live check only when allowed; never bypass access controls       |

Do not duplicate a full set of shallow module unit tests after introducing a deep module. Keep tests that verify distinct invariants at their owning interface.

## Incremental legacy rule

Before a change, trace inbound callers, direct SQL writers, transactions and contracts. Improve the touched path when doing so clarifies ownership at reasonable cost. Do not wrap the entire existing backend in new pass-through layers. Document any significant temporary violation in the feature completion record and leave untouched behavior alone when refactoring would broaden risk without improving the requested change.

## Review checklist

- Is the driving adapter obvious?
- Does the use case own workflow and policy coordination?
- Can the domain compile/test without framework, Bun SQL or network modules?
- Is each seam justified by I/O, meaningful variation, security, or testing value?
- Are invariants enforced for all writers, including database constraints where needed?
- Are source URLs fixed/approved, redirect behavior safe, and failures isolated?
- Are transaction, retries and idempotency explicit?
- Do tests prove outcomes at the interface where behavior belongs?
- Does the implementation respect `GLOSSARY.md`, source rights, override ownership and the data model?
