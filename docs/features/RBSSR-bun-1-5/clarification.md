# Evidence and decisions

[Sources](context.md) · [Decision record](ADR.md) · [Execution](plan.md)

## Fact — current owners and consumers

| Evidence | Writer → reader | Invariant and change |
|---|---|---|
| S3, S4 | package.json and bun.lock → CI, release and both Docker stages | Development pins are 1.4.5. Published engine floor is 1.3.14 despite AGENTS.md mentioning 1.3.10. Preserve the package contract. |
| S2, S5 | createProductionServerEntrypointSource → startHttpServer → createServer → createRequestExecutor | Production sets mode explicitly. Dev has its own WebSocket listener. HTTP/2 arrived in 1.4.1. Browser negotiation and origin negotiation are independent. |
| S5, S6 | renderDocumentStream → middleware → finalized response → client | HTML carries no-transform to protect hydration. Internal transitions stream independently. Measure decoded shell delivery separately from headers. |
| S5, S7 | build output and public copy → tryServeStatic → Bun.file → browser cache | Static handling precedes app middleware. Only known emitted hashed assets qualify. Public files can share the output directory. |
| S8 | Image markup → optimizer validation → resize and encode → immutable response | Compare actual decoded output for local fixtures. Keep existing input validation and public API. |

## Accepted decisions

The requested plan-feature skill requires human confirmation of significant ADR choices before dependent implementation. The user confirmed both on 2026-12-24 in [entries 3 and 4](conversation.md). No open human decisions remain.

| ID | Documentation and code checked | Question asked and resolution | Impact |
|---|---|---|---|
| D1 | S2, S6, S7 document streaming and asset caching. S5 and S9 show separate entry points and uncompressed docs HTML. No compression policy exists. | Approve opt-in listener compression for audited public HTML/JSON and optional hashed variants, or leave compression to proxies? Approved opt-in per [ADR](ADR.md). | A · AC-03/T3 and AC-04/T4 |
| D2 | S2, S5 and S6 show Bun supports ALPN but RBSSR exposes host and port only. | Approve optional listener TLS and HTTP/2, or keep TLS termination external only? Approved optional native support for direct hosts. | A · AC-05/T5 |

## Evidence gaps and risks — inference

| ID | Owner and effect | Resolution and fallback |
|---|---|---|
| M1 | Benchmark executor, AC-02/T2 and AC-06/T6. No controlled 1.5 runs in S9. | Collect paired samples. Withhold speed claims if unavailable. No human input required. |
| R1 | Release engineer, AC-01/T1. Runtime defaults, CSS targets and async tests may change. | Compare against baseline and restore pins together on regression. |
| R2 | Runtime owner, AC-03/T3. Buffering and compression side channels. | Gate on decoded shell test and explicit safe route audit. Keep unsafe routes identity. |
| R3 | Build owner, AC-04/T4. Stale or user-supplied variants could poison caches. | Bind representations to current build output. Reject collisions and fall back to identity when acceptable. |
| R4 | Server owner, AC-05/T5. Secrets or protocol downgrade. | Startup validation, test-only certs and negotiated protocol checks. |

[Plan](plan.md) maps each criterion to its executor and independent proof.
