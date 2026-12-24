# Production transport ownership

**Accepted** · 2026-12-24 · Feature scope · Owner: RBSSR maintainer. User confirmed 2026-12-24 for D1 (T3, T4) and D2 (T5). See [conversation entries 3 and 4](conversation.md).

## D1 — Compression

Keep the existing production listener responsible for wire encoding after middleware and configured headers. Default off. Let an app explicitly opt safe public GET paths into gzip for HTML and JSON. Enable only audited docs pages initially. Allow independent build-time compression of hashed JS/CSS and negotiate those verified files at the production static handler, which knows the asset identity. Share one encoding selector. Pass activation from the listener so embedded fetch consumers retain their existing contract.

An edge-only approach already covers sampled assets but leaves HTML with no-transform uncompressed. Removing that directive weakens an intentional hydration safeguard. Encoding every fetch result would also change tests, internal streams and custom adapters. Path opt-in requires the application owner to exclude routes mixing secrets with reflected input, even for anonymous visitors.

## D2 — TLS and HTTP/2

Offer optional production-only HTTP/2 over TLS at startHttpServer. Resolve operator-provided certificate and private key paths only at startup. Keep HTTP/1.1 fallback via ALPN. Reject partial credentials or unsupported explicit configurations before listening. Never silently downgrade to plaintext. Keep development HMR and the existing tunnel unchanged. Proxy-only TLS is simpler for managed hosts but leaves direct hosts to maintain a separate listener.

## Consequences

No migration for existing configs. New capabilities may require Bun 1.5 when enabled. Maintain compatibility with older consumers when off. Disable compression and rebuild without variants to revert. For TLS rollback restore the prior TLS terminator before switching listeners. Restart for certificate replacement. No secrets in generated files, browser bundles or logs.

Evidence and gates are in [context](context.md), [clarification](clarification.md) and [plan](plan.md).
