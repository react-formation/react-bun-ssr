---
title: Request-Scoped Caching for SQL and API Calls in Bun SSR
navTitle: Request Cache
description: Memoize SQL queries and API calls per request with cache(): one execution shared by middleware, loaders, actions, API handlers, deferred data, and rendering.
section: Data
order: 4
kind: guide
tags: cache,memoization,sql,fetch,request-scope
---

# Request Cache

`cache(key, fn)` memoizes a server helper — a SQL query, an API call, or any computation — for the lifetime of one HTTP request. Repeated calls with the same key and arguments execute `fn` once and share the result across middleware, loaders, actions, API handlers, deferred promises, and rendering.

It is the react-bun-ssr equivalent of React's `cache()` for the request scope: memoization lasts one request and never persists between requests.

## Minimal working example

```ts
// app/lib/users.server.ts
import { Database } from "bun:sqlite";
import { cache } from "react-bun-ssr/route";

const db = new Database("app.db");

export const getUser = cache("app/lib/users.server.ts#getUser", (id: string) => {
  return db.query("select id, name from users where id = ?").get(id);
});
```

```ts
// app/lib/github.server.ts
import { cache } from "react-bun-ssr/route";

export const getRepo = cache(
  "app/lib/github.server.ts#getRepo",
  async (owner: string, repo: string) => {
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: { accept: "application/vnd.github+json" },
    });
    if (!response.ok) {
      throw new Error(`GitHub request failed: ${response.status}`);
    }
    return response.json();
  },
);
```

```ts
// app/middleware.ts
import { getUser } from "./lib/users.server";

export default async function middleware(ctx, next) {
  ctx.locals.user = await getUser("u1");
  return next();
}
```

```tsx
// app/routes/profile.tsx
import { useLoaderData } from "react-bun-ssr/route";
import { getUser } from "../lib/users.server";

export async function loader() {
  // Same request as the middleware call: returns the memoized result.
  return { user: await getUser("u1") };
}

export default function Profile() {
  const data = useLoaderData<{ user: { name: string } }>();
  return <h1>{data.user.name}</h1>;
}
```

## Why the key is explicit

react-bun-ssr bundles every route, layout, middleware, and server companion separately. A helper module imported by two of those files can be evaluated twice, producing two different function objects. `cache` therefore keys entries by the string you pass instead of the function identity, so both copies share one entry for the request.

- Keep the key stable and unique for each logical computation — prefix it with the module path.
- Calling `cache()` without a non-empty string key throws a `TypeError`.
- Two different helpers that share a key also share results; do not reuse a key for different work.

## What gets memoized

- **Arguments**: primitives are compared by value; objects and functions by identity. Pass primitives, or a stable object, when you want a cache hit.
- **Async work**: the promise itself is stored, so concurrent first calls share one in-flight execution.
- **Errors**: a thrown error or rejected promise is cached for the remainder of the request and rethrown to later callers.
- **Scope**: one store per HTTP request. Document requests, transitions, actions, and API calls each get their own store; a `<Link>` prefetch and the navigation that follows are two requests.
- **Outside a request** (module evaluation, scripts): the wrapper calls `fn` directly.
- **Browser bundles**: `cache` is a pass-through.

## Limits

- Results are not persisted across requests; `cache` is not a replacement for a shared cache or HTTP cache headers.
- Do not store a memoized value or promise in module scope: a later request would reuse data from the request that created it.
- `fetch` calls are not intercepted automatically. Wrap the function that performs the call, as in the example above.

## Related APIs

- [`cache`](/docs/api/react-bun-ssr-route)
- [`Loader`](/docs/api/react-bun-ssr-route)
- [`Middleware`](/docs/api/react-bun-ssr-route)
- [Loaders](/docs/data/loaders)
- [Middleware](/docs/routing/middleware)
