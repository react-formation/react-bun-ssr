# Worked example: authorized source ingestion

This is a target design for a complex backend workflow under [ADR 0002](../adr/0002-hexagonal-backend-architecture.md). It is deliberately explicit about catalog invariants and adapters. Current code is more combined: `app/server/ingestion.ts` owns substantial SQL and workflow, while `app/server/sources.ts` fetches/parses approved feeds into `CatalogRecord`s. Treat the sketch as guidance for incremental work, not a claim that these interfaces already exist.

## Behavior and invariants

Given an enabled, approved source, synchronize one bounded snapshot. Validate every record and preserve provenance. Replaying a snapshot must not duplicate records or price observations. A changed price appends an observation. A failed/incomplete fetch must not mark old offers unavailable. Manual overrides remain operator-owned. Uncertain cross-source identity produces a review candidate, never an automatic merge. A failed source does not stop another source. Only approved fixed URLs may be fetched; redirects are refused.

## Flow

```text
Daily scheduler / protected admin sync
          │ parse source ID + authorize
          ▼
SynchronizeSource use case ── SourceCatalog port ── Approved feed adapter
          │                         (approved ID only)  (HTTP + parse + validate)
          ├── CatalogSnapshotStore port ── PostgreSQL adapter
          │    transaction + advisory lock + upsert + price history
          └── RunReporter port ── PostgreSQL run-status adapter
```

### Inbound driver

The worker calls `synchronizeEnabledSources`; an admin action calls `synchronizeSource` after independent operator authorization. Both use the same application workflow. The admin handler never accepts a URL and never fetches a submitted link. The use case validates that the source is approved/enabled through its source catalog capability before retrieval.

### Application contract sketch

```ts
type SourceId = string;
type SyncResult =
  | { kind: "succeeded"; records: number; changedOffers: number }
  | { kind: "skipped"; reason: "disabled" | "already-running" }
  | { kind: "failed"; code: "SOURCE_UNAVAILABLE" | "INVALID_SNAPSHOT" | "PERSISTENCE_FAILED" };

interface ApprovedSourceCatalog {
  getEnabledApproved(id: SourceId): Promise<ApprovedSource | null>;
}
interface SourceSnapshotReader {
  fetchSnapshot(source: ApprovedSource): Promise<CompleteSnapshot>;
}
interface CatalogSnapshotWriter {
  /** Atomically store source records, offer changes, and history under a source lock. */
  persist(snapshot: CompleteSnapshot): Promise<PersistSummary>;
}
interface IngestionRunLog {
  start(id: SourceId): Promise<{ kind: "started"; id: RunId } | { kind: "already-running" }>;
  finish(id: RunId, result: SyncResult): Promise<void>;
}

async function synchronizeSource(id: SourceId, deps: Dependencies): Promise<SyncResult> {
  const source = await deps.sources.getEnabledApproved(id);
  if (!source) return { kind: "skipped", reason: "disabled" };
  const run = await deps.runs.start(id);
  if (run.kind === "already-running") return { kind: "skipped", reason: run.kind };
  try {
    const snapshot = await deps.reader.fetchSnapshot(source); // only complete snapshots tombstone offers
    const saved = await deps.writer.persist(snapshot);
    const result = { kind: "succeeded", records: saved.records, changedOffers: saved.changedOffers } as const;
    await deps.runs.finish(run.id, result);
    return result;
  } catch (error) {
    const result = { kind: "failed", code: classifySafeFailure(error) } as const;
    await deps.runs.finish(run.id, result);
    return result;
  }
}
```

This sketch intentionally does not dictate whether run status shares the snapshot transaction. The required guarantees do: an interrupted run is detectable, snapshot data remains atomic, and failure status is recorded without exposing raw feed content. Decide the exact transaction boundary from desired recovery behavior and test it.

## Adapter responsibilities

### Approved feed adapter

- Maps configured `sourceId` to a fixed HTTPS endpoint; caller cannot supply a URL.
- Enforces timeout, response-size and page-count limits, bounded concurrency and retry/backoff.
- Rejects redirects, credentials in URLs and unsafe hosts; does not parse arbitrary HTML or execute source markup.
- Parses source-native records, validates schema and license/attribution, maps external names to Catalog vocabulary, and returns a complete/partial marker.
- Never persists records. A partial fetch cannot trigger disappearance/tombstone behavior.

### PostgreSQL snapshot adapter

- Holds a per-source session advisory lock on a reserved connection while the approved feed is fetched; it does not hold a database transaction open during network I/O.
- Implements idempotent `(source_id, external_id)` upserts and atomic record/edition/format/offer writes in a short snapshot transaction.
- Uses constraints and parameterized SQL; records raw-normalized provenance only as permitted by the source.
- Appends `price_history` only for meaningful observed changes, never from inferred/reference prices.
- Does not write `product_overrides`; operator-owned corrections survive subsequent imports.
- Creates a match candidate for uncertain identity and does not merge entries.
- Tombstones a disappeared offer only after a successful complete snapshot from that source.

## Failure isolation and retry

The batch use case enumerates enabled sources and calls `synchronizeSource` independently. Retry transient transport/storage failures with bounded exponential backoff; validation/permission errors are not retried indefinitely. One source result cannot abort the loop. Checkpoint only completed pages/snapshots in a way that cannot make incomplete data appear complete.

## Tests

1. Domain: same source identity, changed price and uncertain matching invariants.
2. Use case: disabled source is not fetched; partial snapshot is not persisted as complete; one failed source does not prevent the next; run result is sanitized.
3. Feed adapter: permitted host, pagination bounds, timeout, malformed schema and redirect refusal.
4. PostgreSQL integration: idempotent replay, changed-price history, transaction rollback, lock serialization, failed sync preserves offers, manual override survives.
5. Admin route: unauthorized caller cannot start a sync; accepted request carries only a source identifier.

Existing equivalents/tests should be reused where possible; use the repository commands listed in `AGENTS.md` and the feature workflow. Do not perform live source polling in routine unit tests.
