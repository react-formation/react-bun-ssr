---
title: Client Navigation and Links for React SSR Apps
navTitle: Navigation
description: Use Link, useRouter, prefetching, route announcements, and soft transitions in react-bun-ssr apps without losing Bun-rendered SSR pages.
section: Routing
order: 4
kind: guide
tags: navigation,link,router,transitions
---

# Navigation

`react-bun-ssr` keeps server rendering as the source of truth, but internal navigation can stay client-side when you use framework primitives.

## Minimal working example

```tsx
import { Link, useRouter } from "react-bun-ssr/route";

export default function TaskNav() {
  const router = useRouter();
  router.onNavigate((nextUrl) => {
    console.log("navigated to", nextUrl.pathname);
  });

  return (
    <>
      <Link to="/tasks" prefetch="intent">Tasks</Link>
      <button type="button" onClick={() => router.push("/tasks/new") }>
        Create task
      </button>
    </>
  );
}
```

## What happens on a client transition

- shared layouts stay mounted
- the framework fetches route payloads from its transition endpoint
- deferred data continues streaming through the transition channel
- the managed `<head>` region is reconciled for the destination route
- the route announcer updates assistive technology with the new page title

## Prefetching

`Link` defaults to `prefetch="intent"`, which means hover, focus, and touchstart can start loading the route module and payload before the click.

Transition responses default to `Cache-Control: no-store`. The client discards speculative payloads with this directive and requests fresh data on navigation. Use `prefetch="none"` to avoid speculative requests for private or expensive loaders. When a response permits reuse, the navigation session keeps its payload for up to 30 seconds from request start.

## Rules

- Use `Link` for internal navigation.
- Plain `<a>` stays a full browser navigation by design.
- `useRouter().refresh()` is a hard reload.
- `useRouter().onNavigate(listener)` runs after completed soft navigations, including browser back/forward transitions.
- `listener` receives the resolved `nextUrl`.
- `push()` and `replace()` prefer the Navigation API when available and fall back automatically.

## Related APIs

- [`Link`](/docs/api/react-bun-ssr-route)
- [`useRouter`](/docs/api/react-bun-ssr-route)
- [`Router`](/docs/api/react-bun-ssr-route)

## Next step

Move into [Loaders](/docs/data/loaders) to see how route data participates in SSR and transitions.
