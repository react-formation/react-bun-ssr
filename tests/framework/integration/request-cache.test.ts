import path from "node:path";
import { afterEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { createServer } from "../../../framework/runtime/server";
import { createFixtureApp } from "../helpers/fixture-app";
import { createTempDirRegistry } from "../helpers/temp-dir";

const tempDirs = createTempDirRegistry();

setDefaultTimeout(20_000);

afterEach(async () => {
  await tempDirs.cleanup();
});

interface RequestCacheCounts {
  viewer: number;
  deferred: number;
}

function resetCounts(): void {
  (globalThis as { __rbssrRequestCacheCounts?: RequestCacheCounts }).__rbssrRequestCacheCounts = {
    viewer: 0,
    deferred: 0,
  };
}

function readCounts(): RequestCacheCounts {
  return (globalThis as { __rbssrRequestCacheCounts?: RequestCacheCounts })
    .__rbssrRequestCacheCounts!;
}

function createDevAssets(routeIds: string[]) {
  return Object.fromEntries(
    routeIds.map(routeId => [
      routeId,
      {
        script: `/__rbssr/client/route__${routeId}.js`,
        css: ["/__rbssr/client/shared.css"],
      },
    ]),
  );
}

async function createCacheFixtureApp(): Promise<string> {
  const runtimeImport = "react-bun-ssr/route";
  const root = await createFixtureApp(
    tempDirs,
    {
      "app/root.tsx": `
        import { Outlet } from "${runtimeImport}";
        export default function Root(){ return <main><Outlet /></main>; }
      `,
      "app/lib/data.server.ts": `
        import { cache } from "${runtimeImport}";

        interface Counts { viewer: number; deferred: number }

        function counts(): Counts {
          const g = globalThis as { __rbssrRequestCacheCounts?: Counts };
          g.__rbssrRequestCacheCounts ??= { viewer: 0, deferred: 0 };
          return g.__rbssrRequestCacheCounts;
        }

        export const getViewer = cache("app/lib/data.server.ts#getViewer", (id: string) => {
          counts().viewer += 1;
          return "viewer:" + id;
        });

        export const loadProfile = cache("app/lib/data.server.ts#loadProfile", async (id: string) => {
          counts().deferred += 1;
          await new Promise(resolve => setTimeout(resolve, 10));
          return "profile:" + id;
        });
      `,
      "app/middleware.ts": `
        import { getViewer, loadProfile } from "./lib/data.server";

        export default async function middleware(ctx, next) {
          ctx.locals.viewer = getViewer("alice");
          ctx.locals.profile = await loadProfile("alice");
          return next();
        }
      `,
      "app/routes/index.tsx": `
        import { Suspense, use } from "react";
        import { defer, useLoaderData } from "${runtimeImport}";
        import { getViewer, loadProfile } from "../lib/data.server";

        function HeadViewer() {
          return <meta name="x-viewer" content={getViewer("alice")} />;
        }

        export function head() {
          return (
            <>
              <title>Request cache</title>
              <HeadViewer />
            </>
          );
        }

        function Profile(props: { profile: Promise<string> }) {
          return <p>{use(props.profile)}</p>;
        }

        export function loader() {
          return defer({
            viewer: getViewer("alice"),
            profile: loadProfile("alice"),
          });
        }

        export default function Index() {
          const data = useLoaderData<{ viewer: string; profile: Promise<string> }>();
          return (
            <section>
              <h1>{data.viewer}</h1>
              <Suspense fallback={<p>loading</p>}>
                <Profile profile={data.profile} />
              </Suspense>
            </section>
          );
        }
      `,
      "app/routes/transition.tsx": `
        import { useLoaderData } from "${runtimeImport}";
        import { getViewer } from "../lib/data.server";

        export function loader() {
          return { viewer: getViewer("alice") };
        }

        export default function Transition() {
          const data = useLoaderData<{ viewer: string }>();
          return <h1>{data.viewer}</h1>;
        }
      `,
      "app/routes/form.tsx": `
        import { getViewer } from "../lib/data.server";

        export function action() {
          return { viewer: getViewer("alice") };
        }

        export default function FormRoute() {
          return <h1>form</h1>;
        }
      `,
      "app/routes/api/whoami.ts": `
        import { getViewer } from "../../lib/data.server";

        export function GET() {
          return { viewer: getViewer("alice") };
        }
      `,
      "app/routes/api/slow.ts": `
        import { loadProfile } from "../../lib/data.server";

        export async function GET() {
          return { profile: await loadProfile("alice") };
        }
      `,
    },
    "rbssr-request-cache",
  );

  return root;
}

function createCacheDevServer(root: string) {
  return createServer(
    { appDir: path.join(root, "app"), mode: "development" },
    {
      dev: true,
      devAssets: createDevAssets(["index", "transition", "form"]),
    },
  );
}

async function createCacheFixtureServer() {
  return createCacheDevServer(await createCacheFixtureApp());
}

describe("request cache integration", () => {
  it("dedupes a cached helper across middleware, loader, head rendering and defer() in one document request", async () => {
    const server = await createCacheFixtureServer();
    resetCounts();

    const response = await server.fetch(new Request("http://localhost/"));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("viewer:alice");
    expect(html).toContain("profile:alice");
    expect(readCounts()).toEqual({ viewer: 1, deferred: 1 });

    // A new document request gets a fresh store and re-executes the helpers.
    const secondResponse = await server.fetch(new Request("http://localhost/"));
    expect(secondResponse.status).toBe(200);
    await secondResponse.text();
    expect(readCounts()).toEqual({ viewer: 2, deferred: 2 });

    // A client transition is a new request too.
    const transitionResponse = await server.fetch(
      new Request("http://localhost/__rbssr/transition?to=/transition"),
    );
    expect(transitionResponse.status).toBe(200);
    const transitionBody = await transitionResponse.text();
    expect(transitionBody).toContain("viewer:alice");
    expect(readCounts()).toEqual({ viewer: 3, deferred: 3 });
  });

  it("shares a cached call between middleware and an action", async () => {
    const server = await createCacheFixtureServer();
    resetCounts();

    const response = await server.fetch(
      new Request("http://localhost/__rbssr/action?to=/form", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: "name=Ada",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      type: "data",
      status: 200,
      data: { viewer: "viewer:alice" },
    });
    expect(readCounts().viewer).toBe(1);
  });

  it("shares a cached call between middleware and an API handler", async () => {
    const server = await createCacheFixtureServer();
    resetCounts();

    const response = await server.fetch(new Request("http://localhost/api/whoami"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ viewer: "viewer:alice" });
    expect(readCounts().viewer).toBe(1);
  });

  it("isolates concurrent requests and starts empty for the next request", async () => {
    const server = await createCacheFixtureServer();
    resetCounts();

    const [first, second] = await Promise.all([
      server.fetch(new Request("http://localhost/api/slow")),
      server.fetch(new Request("http://localhost/api/slow")),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await first.json()).toEqual({ profile: "profile:alice" });
    expect(await second.json()).toEqual({ profile: "profile:alice" });
    // Middleware and handler shared one execution per request.
    expect(readCounts().deferred).toBe(2);

    const third = await server.fetch(new Request("http://localhost/api/slow"));
    expect(third.status).toBe(200);
    expect(await third.json()).toEqual({ profile: "profile:alice" });
    expect(readCounts().deferred).toBe(3);
  });

  it("dedupes in production builds where middleware and routes are bundled separately", async () => {
    const root = await createCacheFixtureApp();
    const server = createServer(
      { appDir: path.join(root, "app"), mode: "production" },
      { dev: false },
    );
    resetCounts();

    const apiResponse = await server.fetch(new Request("http://localhost/api/whoami"));
    expect(apiResponse.status).toBe(200);
    expect(await apiResponse.json()).toEqual({ viewer: "viewer:alice" });
    expect(readCounts()).toEqual({ viewer: 1, deferred: 1 });

    const pageResponse = await server.fetch(new Request("http://localhost/"));
    expect(pageResponse.status).toBe(200);
    const html = await pageResponse.text();
    expect(html).toContain("viewer:alice");
    expect(readCounts()).toEqual({ viewer: 2, deferred: 2 });
  });
});
