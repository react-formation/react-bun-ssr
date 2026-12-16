# OpenTelemetry integration

RBSSR provides lifecycle observation hooks but does not install or configure an OpenTelemetry SDK/exporter. Applications own sampling, privacy policy, processors, export, and shutdown.

## Server integration

`createServer(config, runtimeOptions)` accepts an optional `onRequest(request, next, observation)` wrapper. The framework calls it for every request, including static and internal responses. The `next` function is idempotent and always executes the framework pipeline. `observation` contains bounded route ID, response kind, status and client/server error class after `next()` resolves. If the observer throws or fails to call `next`, the framework still executes the request. An observer may return a wrapped response to observe streaming completion or cancellation; without that, the hook ends when the framework returns the stream response.

Use the request hook to start/end a server span and record only bounded route IDs, response kind, status and elapsed time. Do not record raw URLs, query strings, headers, bodies, or exception messages by default. Application context managers are responsible for async context propagation and isolation. To include stream failures or cancellation, return a response whose body is a backpressure-preserving wrapper around the original body; end the span on stream completion, error or cancellation.

## Browser integration

`subscribeToNavigation` continues to report completed navigations. The new lifecycle subscription reports start and terminal navigation events with a safe route identity and outcome. Application code should sanitize or map route identifiers before export and must avoid visitor input.

## Dependency choice

Install and initialize an OpenTelemetry SDK in the application, not RBSSR. Initialize instrumentation before importing the server runtime. Use a bounded exporter queue and a no-op exporter when telemetry is disabled. Browser export should use an application's protected same-origin relay rather than expose collector credentials.
