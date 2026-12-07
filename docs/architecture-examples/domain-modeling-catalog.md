# Worked example: modeling TavernRadar's catalog

This example applies [ADR 0003](../adr/0003-domain-driven-design-rules.md) to the current catalog and data model. It uses terms in root [GLOSSARY.md](../../GLOSSARY.md); it does not claim that every conceptual distinction has a complete implementation yet.

## Separate the concepts

```text
Work (creative work)
  └─ Edition (release / language)
       └─ Format (PDF, print, online, VTT adaptation)
            └─ Offer (seller, currency, amount/kind, verified time)

Source record ── evidence/provenance about source identity and reuse
Product relationship ── evidence-backed relation between catalog entries
Match candidate ── uncertain identity requiring review
Price observation ── point-in-time amount/kind for one offer
```

Current implementation maps source records to distinct `products`, editions, formats and offers. It does **not** yet have a canonical cross-source Work grouping. A `related` review creates a relationship; it does not merge product records or their offers. Keep that distinction visible in UI and code until identity and lifecycle rules justify a richer model.

## Rules carried by this model

- An Offer identifies one seller path for one specific Format; compare offers only when the represented format/edition is meaningfully equivalent.
- A paid amount is exact integer minor units with an ISO currency. Currency is inseparable from amount. Unknown amount is not zero.
- Price history is observation, not a promise that a past price remains available.
- Compatibility is confirmed only from evidence; unknown stays unknown.
- Language belongs to the Edition/content, while UI locale is a presentation preference.
- Source record provenance (approved source, source identity, URL, license, attribution, verification time) travels with imported facts.
- Product overrides are operator-owned; imports must not silently overwrite them.
- A match candidate expresses uncertainty. Human review can record a justified relationship; matching signals alone cannot merge canonical works.
- A Bundle is a distinct offer/package containing products at tiers. Advertised retail values cannot be added unless verified and comparable; ownership-adjusted value needs explicit user-owned items and same-currency/format rules.

## Example: same adventure, three listings

Suppose the creator confirms that “Ash Below” has a PDF listing, a Foundry adaptation and a print edition. Model one creative Work if the evidence supports it. Keep distinct release/format/compatibility facts and distinct Offers. A $10 PDF, $15 VTT adaptation and $22 print book are not three prices for an equivalent purchase. If the VTT adaptation contains extra material, represent the relationship and its evidence instead of flattening that difference.

If only title and publisher match, create a Match candidate with confidence/evidence for review. Do not auto-group or display the listings as equivalent. When no direct work identity exists in schema, preserve separate Products and an explicit relationship after review.

## Persistence and ownership

The current schema uses constraints to enforce source external identity uniqueness, valid money combinations, foreign keys and offer references. Ingestion owns imported facts and price observations. Admin workflows own overrides and publication/review decisions. Search queries project these records into a page-oriented read shape; that SQL projection is not a new domain aggregate.

Only introduce an aggregate boundary when an operation must atomically protect an invariant, such as a future reviewed canonical grouping with strict edition membership rules. Then define the allowed state transitions and concurrency behavior first. Do not make the entire product/offer/history graph one aggregate merely because it joins on a detail page.

See [data model](../data-model.md), [architecture](../architecture.md), [GLOSSARY.md](../../GLOSSARY.md), and the [ingestion architecture example](hexagonal-source-ingestion.md) for persistence and adapter constraints.
