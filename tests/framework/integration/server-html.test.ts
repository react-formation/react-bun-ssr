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

describe("server HTML request contracts", () => {
  it("keeps document language request-scoped in HTML and transition payloads", async () => {
    const root = await createFixtureApp(tempDirs, {
      "app/root.tsx": `
        import { Outlet } from "react-bun-ssr/route";
        export function documentLang({ url }) {
          const locale = url.pathname.split("/")[1];
          return locale === "fr" || locale === "en" ? locale : undefined;
        }
        export default function Root(){ return <main><Outlet /></main>; }
        export function NotFound(){ return <h1>missing</h1>; }
        export function CatchBoundary(){ return <h1>caught</h1>; }
        export function ErrorBoundary(){ return <h1>error</h1>; }
      `,
      "app/routes/[locale].tsx": `
        import { useLoaderData } from "react-bun-ssr/route";
        export default function Page(){
          const data = useLoaderData<{ language: string }>();
          return <h1>{data.language === "fr" ? "Bonjour" : "Hello"}</h1>;
        }
      `,
      "app/routes/[locale].server.ts": `
        import type { DocumentLangFn, Loader } from "react-bun-ssr/route";
        export const loader: Loader = async ({ params }) => {
          await Bun.sleep(params.locale === "fr" ? 10 : 1);
          return { language: params.locale };
        };
        export const documentLang: DocumentLangFn = ({ data }) =>
          (data as { language: string }).language;
      `,
      "app/routes/default.tsx": `export default function Page(){ return <h1>default</h1>; }`,
      "app/routes/[locale]/caught.tsx": `
        import { routeError } from "react-bun-ssr/route";
        export function loader(){ throw routeError(403); }
        export default function Page(){ return null; }
      `,
      "app/routes/[locale]/error.tsx": `
        export function loader(){ throw new Error("locale failure"); }
        export default function Page(){ return null; }
      `,
    }, "rbssr-document-language");
    const server = createServer({ appDir: path.join(root, "app"), mode: "development" });

    await Promise.all(Array.from({ length: 12 }, async (_, index) => {
      const locale = index % 2 === 0 ? "fr" : "en";
      const response = await server.fetch(new Request(`http://localhost/${locale}`));
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain(`<html lang="${locale}">`);
      expect(html).toContain(locale === "fr" ? "Bonjour" : "Hello");
      expect(html).toContain(`"documentLang":"${locale}"`);

      const transition = await server.fetch(new Request(`http://localhost/__rbssr/transition?to=/${locale}`));
      const initial = JSON.parse((await transition.text()).split("\n")[0]!);
      expect(initial.payload.documentLang).toBe(locale);
    }));

    for (const [pathname, status, language] of [
      ["/default", 200, "en"],
      ["/fr/caught", 403, "fr"],
      ["/fr/error", 500, "fr"],
      ["/fr/missing", 404, "fr"],
    ] as const) {
      const response = await server.fetch(new Request(`http://localhost${pathname}`));
      expect(response.status).toBe(status);
      expect(await response.text()).toContain(`<html lang="${language}">`);
      const transition = await server.fetch(new Request(`http://localhost/__rbssr/transition?to=${pathname}`));
      const initial = JSON.parse((await transition.text()).split("\n")[0]!);
      expect(initial.status).toBe(status);
      expect(initial.payload.documentLang).toBe(language);
    }
  });

  it("supports object, primitive, and null loader results plus cookies, locals, and HEAD", async () => {
    const runtimeImport = "react-bun-ssr/route";
    const root = await createFixtureApp(tempDirs, {
      "app/root.tsx": `
        import { Outlet } from "${runtimeImport}";
        export default function Root(){ return <main><Outlet /></main>; }
        export function NotFound(){ return <h1>root-missing</h1>; }
      `,
      "app/middleware.ts": `
        export default async function middleware(ctx, next) {
          ctx.locals.viewer = "alice";
          ctx.response.headers.set("x-middleware", "on");
          return next();
        }
      `,
      "app/routes/object.tsx": `
        import { useLoaderData } from "${runtimeImport}";
        export function loader(){ return { message: "object" }; }
        export default function ObjectRoute(){
          const data = useLoaderData<{ message: string }>();
          return <h1>{data.message}</h1>;
        }
      `,
      "app/routes/primitive.tsx": `
        import { useLoaderData } from "${runtimeImport}";
        export function loader(){ return "primitive"; }
        export default function PrimitiveRoute(){
          const data = useLoaderData<string>();
          return <h1>{data}</h1>;
        }
      `,
      "app/routes/empty.tsx": `
        import { useLoaderData } from "${runtimeImport}";
        export function loader(){ return null; }
        export default function EmptyRoute(){
          const data = useLoaderData<null>();
          return <h1>{String(data)}</h1>;
        }
      `,
      "app/routes/context.tsx": `
        import { useLoaderData } from "${runtimeImport}";
        export function loader({ cookies, locals }){
          return {
            session: cookies.get("session") ?? null,
            viewer: String(locals.viewer ?? "missing"),
          };
        }
        export default function ContextRoute(){
          const data = useLoaderData<{ session: string | null; viewer: string }>();
          return <h1>{data.session}:{data.viewer}</h1>;
        }
      `,
      "app/routes/raw-response.tsx": `
        export function loader(){ return new Response("plain-response", { status: 202 }); }
        export default function RawResponseRoute(){ return <p>never</p>; }
      `,
      "app/routes/missing.tsx": `
        import { notFound } from "${runtimeImport}";
        export function loader(){ return notFound({ slug: "missing" }); }
        export function NotFound(){ return <h1>route-missing</h1>; }
        export default function MissingRoute(){ return <p>never</p>; }
      `,
      "app/routes/form.tsx": `
        import { useLoaderData, redirect } from "${runtimeImport}";
        export function loader(ctx){
          const g = globalThis;
          g.__rbssrFormLoaderRuns = Number(g.__rbssrFormLoaderRuns ?? 0) + 1;
          ctx.response.headers.append("x-loader", "form");
          return { runs: g.__rbssrFormLoaderRuns };
        }
        export function action({ formData, locals, response }){
          const name = String(formData?.get("name") ?? "").trim();
          if (!name) {
            response.headers.set("x-action-error", "1");
            response.cookies.set("flash", "missing-name", { path: "/", httpOnly: true, sameSite: "lax" });
            return { error: "Name required", viewer: String(locals.viewer ?? "missing") };
          }
          response.cookies.set("flash", "created", { path: "/", httpOnly: true, sameSite: "lax" });
          return redirect("/object");
        }
        export default function FormRoute(){
          const loaderData = useLoaderData<{ runs: number }>();
          return <h1>{loaderData.runs}</h1>;
        }
      `,
      "app/routes/action-catch.tsx": `
        import { routeError } from "${runtimeImport}";
        export function action(){
          throw routeError(403, { reason: "blocked" });
        }
        export default function ActionCatchRoute(){ return <p>never</p>; }
      `,
      "app/routes/action-error.tsx": `
        export function action(){
          throw new Error("action boom");
        }
        export default function ActionErrorRoute(){ return <p>never</p>; }
      `,
      "app/routes/stub-no-server.tsx": `
        import { createRouteAction } from "${runtimeImport}";
        export const action = createRouteAction<{ ok: boolean }>();
        export default function StubNoServerRoute(){ return <h1>stub-no-server</h1>; }
      `,
    }, "rbssr-server-html");

    const server = createServer(
      { appDir: path.join(root, "app"), mode: "development" },
      { dev: true, devAssets: createDevAssets(["object", "primitive", "empty", "context", "raw_response", "missing", "form", "action_catch", "action_error", "stub_no_server"]) },
    );

    const objectResponse = await server.fetch(new Request("http://localhost/object"));
    expect(objectResponse.status).toBe(200);
    expect(await objectResponse.text()).toContain("object");
    expect(objectResponse.headers.get("x-middleware")).toBe("on");

    const primitiveResponse = await server.fetch(new Request("http://localhost/primitive"));
    expect(primitiveResponse.status).toBe(200);
    expect(await primitiveResponse.text()).toContain("primitive");

    const emptyResponse = await server.fetch(new Request("http://localhost/empty"));
    expect(emptyResponse.status).toBe(200);
    expect(await emptyResponse.text()).toContain("null");

    const contextResponse = await server.fetch(
      new Request("http://localhost/context", {
        headers: {
          cookie: "session=abc123",
        },
      }),
    );
    expect(contextResponse.status).toBe(200);
    const contextHtml = await contextResponse.text();
    expect(contextHtml).toContain("abc123");
    expect(contextHtml).toContain("alice");

    const rawResponse = await server.fetch(new Request("http://localhost/raw-response"));
    expect(rawResponse.status).toBe(202);
    expect(await rawResponse.text()).toBe("plain-response");

    const headResponse = await server.fetch(
      new Request("http://localhost/object", { method: "HEAD" }),
    );
    expect(headResponse.status).toBe(200);
    expect(await headResponse.text()).toBe("");

    const notFoundResponse = await server.fetch(new Request("http://localhost/missing"));
    expect(notFoundResponse.status).toBe(404);
    expect(await notFoundResponse.text()).toContain("route-missing");

    const formGet = await server.fetch(new Request("http://localhost/form"));
    expect(formGet.status).toBe(200);
    expect(await formGet.text()).toContain(">1</h1>");
    expect(formGet.headers.get("x-loader")).toContain("form");

    const formPostDocument = await server.fetch(new Request("http://localhost/form", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "name=",
    }));
    expect(formPostDocument.status).toBe(405);
    expect(await formPostDocument.text()).toContain("createRouteAction");

    const formActionError = await server.fetch(new Request("http://localhost/__rbssr/action?to=/form", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "name=",
    }));
    expect(formActionError.status).toBe(200);
    expect(await formActionError.json()).toEqual({
      type: "data",
      status: 200,
      data: { error: "Name required", viewer: "alice" },
    });
    expect(formActionError.headers.get("x-action-error")).toBe("1");
    expect(formActionError.headers.get("set-cookie")).toContain("flash=missing-name");

    const formActionSuccess = await server.fetch(new Request("http://localhost/__rbssr/action?to=/form", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "name=Alice",
    }));
    expect(formActionSuccess.status).toBe(200);
    expect(await formActionSuccess.json()).toEqual({
      type: "redirect",
      status: 302,
      location: "/object",
    });
    expect(formActionSuccess.headers.get("set-cookie")).toContain("flash=created");

    const actionCatchEnvelope = await server.fetch(new Request("http://localhost/__rbssr/action?to=/action-catch", {
      method: "POST",
    }));
    expect(actionCatchEnvelope.status).toBe(200);
    expect(await actionCatchEnvelope.json()).toEqual({
      type: "catch",
      status: 403,
      error: {
        type: "route_error",
        status: 403,
        statusText: "Error",
        data: { reason: "blocked" },
      },
    });

    const actionErrorEnvelope = await server.fetch(new Request("http://localhost/__rbssr/action?to=/action-error", {
      method: "POST",
    }));
    expect(actionErrorEnvelope.status).toBe(200);
    expect(await actionErrorEnvelope.json()).toEqual({
      type: "error",
      status: 500,
      message: "action boom",
    });

    const stubOnlyActionResponse = await server.fetch(new Request("http://localhost/__rbssr/action?to=/stub-no-server", {
      method: "POST",
    }));
    expect(stubOnlyActionResponse.status).toBe(405);
    const stubOnlyActionEnvelope = await stubOnlyActionResponse.json() as {
      type: string;
      status: number;
      message?: string;
    };
    expect(stubOnlyActionEnvelope.type).toBe("error");
    expect(stubOnlyActionEnvelope.status).toBe(405);
    expect(stubOnlyActionEnvelope.message).toContain("no server action export");

    const unmatchedResponse = await server.fetch(new Request("http://localhost/does-not-exist"));
    expect(unmatchedResponse.status).toBe(404);
    expect(await unmatchedResponse.text()).toContain("root-missing");
  });

  it("skips request preparation hooks for static assets and internal dev endpoints", async () => {
    const root = await createFixtureApp(tempDirs, {
      "app/root.tsx": `export default function Root(){ return <main />; }`,
      "app/routes/index.tsx": `export default function Index(){ return <h1>home</h1>; }`,
      "app/public/logo.txt": "logo",
    }, "rbssr-server-html-hook-skip");

    let hookCalls = 0;
    const server = createServer(
      { appDir: path.join(root, "app"), mode: "development" },
      {
        dev: true,
        devAssets: createDevAssets(["index"]),
        onBeforeRequest: async () => {
          hookCalls += 1;
        },
        reloadVersion: () => 1,
      },
    );

    const staticResponse = await server.fetch(new Request("http://localhost/logo.txt"));
    expect(staticResponse.status).toBe(200);
    expect(hookCalls).toBe(0);

    const internalResponse = await server.fetch(new Request("http://localhost/__rbssr/version"));
    expect(internalResponse.status).toBe(200);
    expect(hookCalls).toBe(0);

    const pageResponse = await server.fetch(new Request("http://localhost/"));
    expect(pageResponse.status).toBe(200);
    expect(hookCalls).toBe(1);
  });
});
