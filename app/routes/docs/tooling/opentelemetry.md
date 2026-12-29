---
title: OpenTelemetry for React Bun SSR Applications
navTitle: OpenTelemetry
description: Understand RBSSR server request and browser navigation hooks, privacy boundaries, and safe application-owned OpenTelemetry setup.
section: Tooling
order: 5
kind: guide
tags: telemetry,tracing,observability
---

# OpenTelemetry integration

RBSSR has no built-in telemetry exporter and does not send telemetry by default. Applications can use the server and browser lifecycle hooks to connect their chosen OpenTelemetry SDK.

## Server requests

Returning a `Response` before calling `next()` skips framework execution, including static files and the image optimizer. Supply any required headers on that response. Returning nothing or throwing lets the request proceed. Keep authorization checks in route handlers because observer errors do not block access.

Pass `onRequest` in the second argument to `createServer`:

```ts
import { context, trace, type Span } from "@opentelemetry/api";
import { createServer } from "react-bun-ssr";

const tracer = trace.getTracer("my-app");

const server = createServer(config, {
  onRequest: async (request, next, observation) => {
    const span = tracer.startSpan("http.server.request", {
      attributes: {
        "http.request.method": request.method,
      },
    });

    try {
      const response = await context.with(trace.setSpan(context.active(), span), next);
      span.setAttribute("http.response.status_code", observation.status ?? response.status);
      if (observation.routeId) span.setAttribute("rbssr.route.id", observation.routeId);
      if (observation.responseKind) span.setAttribute("rbssr.response.kind", observation.responseKind);
      if (observation.errorClass) span.setAttribute("error.type", observation.errorClass);
      return observeResponseBody(response, span);
    } catch (error) {
      span.recordException(error);
      span.end();
      throw error;
    }
  },
});
```

For the CLI, put the same callback under `runtimeOptions` in `rbssr.config.ts`:

```ts
import { defineConfig } from "react-bun-ssr";

export default defineConfig({
  runtimeOptions: {
    onRequest: async (request, next, observation) => {
      // Use the same observer shown above.
      return next();
    },
  },
});
```

The framework invokes the hook for every request, including static files and internal endpoints. `next()` is idempotent. Return the original response unless intentionally wrapping its body; if the hook throws or does not call `next`, RBSSR still runs the request and returns its response. Use your SDK's context manager to scope `next()` across async work; do not keep request context in a global variable. `observation` is the third callback argument. CLI config runtime options are merged with RBSSR's internal options; explicit options passed to `createServer` take precedence.

For streamed responses, a reader wrapper can keep the span open through completion, errors and cancellation while preserving backpressure:

```ts
function observeResponseBody(response: Response, span: Span): Response {
  if (!response.body) {
    span.end();
    return response;
  }

  const reader = response.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const result = await reader.read();
        if (result.done) {
          span.end();
          controller.close();
        } else {
          controller.enqueue(result.value);
        }
      } catch (error) {
        span.recordException(error);
        span.end();
        controller.error(error);
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        span.setAttribute("http.response.cancelled", true);
        span.end();
      }
    },
  });

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}
```

Without a body wrapper, the request hook observes response creation only. With the wrapper above, the span covers response consumption and records stream failures or cancellation.

## Browser navigations

From RBSSR 0.7.1, import browser telemetry and its `ClientNavigationLifecycleEvent` type from `react-bun-ssr/client`. This entry excludes server startup and compression. Keep server instrumentation in the main package entry.

`subscribeToNavigationLifecycle` reports `start`, `complete`, `abort`, and `error` events. Events include a framework route ID when a route matches, navigation ID, and duration for terminal events. They contain no raw path, query, fragment, or user input. Existing `subscribeToNavigation` behavior is unchanged.

```ts
import { subscribeToNavigationLifecycle } from "react-bun-ssr/client";

const unsubscribe = subscribeToNavigationLifecycle(event => {
  // Map route IDs to a bounded attribute set before exporting.
});
```

Listener exceptions are isolated from navigation. Unsubscribe when the owning integration is disposed.

## Privacy and context propagation

Avoid recording raw URLs, query strings, hashes, headers, bodies, user identifiers, source data, or error messages by default. Extract only trace context needed for a same-origin request and let the OpenTelemetry context manager propagate it through `next()`. Use browser SDK instrumentation for framework fetches and configure it to propagate context only to trusted same-origin endpoints. Trace IDs are correlation values, never authorization credentials.

Initialize server instrumentation before importing the RBSSR server runtime. Bound sampling, queues and attribute cardinality. Export failures must not block request handling; flush the SDK during application shutdown with a bounded timeout. Browser export should use an application-owned same-origin relay rather than expose collector credentials.
