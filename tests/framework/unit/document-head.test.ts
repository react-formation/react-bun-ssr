import { describe, expect, it, spyOn } from "bun:test";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  collectHeadElements,
  collectHeadMarkup,
  renderDocument,
  renderDocumentStream,
} from "../../../framework/runtime/render";
import type { RouteModuleBundle } from "../../../framework/runtime/types";

const basePayload = {
  routeId: "index",
  loaderData: { message: "ok" },
  params: { id: "42" },
  url: "http://localhost/tasks/42",
};

const modules: RouteModuleBundle = {
  root: {
    default: () => null,
    head: () => createElement("title", null, ["Root", " ", "Title"]),
    meta: () => ({ description: "root-description" }),
  },
  layouts: [
    {
      default: () => null,
      head: () => createElement("meta", { property: "layout:flag", content: "on" }),
      meta: () => ({ keywords: "layout,docs" }),
    },
  ],
  route: {
    default: () => null,
    head: () => createElement("title", null, ["Route", " ", 7]),
    meta: () => ({ robots: "index,follow" }),
  },
};

describe("document and head contracts", () => {
  it.each([false, true])("preserves JSON-LD script text in both renderers (raw HTML: %s)", async rawHtml => {
    const structured = {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: 'Édition "test" & </script><script>alert(1)</script>',
    };
    const json = JSON.stringify(structured).replace(/</g, "\\u003c");
    const script = rawHtml
      ? createElement("script", { type: "application/ld+json", dangerouslySetInnerHTML: { __html: json } })
      : createElement("script", { type: "application/ld+json" }, json);
    const jsonModules: RouteModuleBundle = {
      root: {
        default: () => null,
        head: () => createElement(Fragment, null,
          createElement(Fragment, null,
            createElement("title", null, ["Structured", " ", "data"]),
            script,
          ),
        ),
      },
      layouts: [],
      route: { default: () => null },
    };
    const errors = spyOn(console, "error").mockImplementation(() => {});
    try {
      const headElements = collectHeadElements(jsonModules, basePayload);
      const options = { payload: basePayload, assets: { css: [] }, routerSnapshot: { pages: [], assets: {} } };
      const html = renderDocument({
        ...options,
        appMarkup: "<main>ok</main>",
        headMarkup: collectHeadMarkup(jsonModules, basePayload),
      });
      const streamedHtml = await new Response(await renderDocumentStream({
        ...options,
        appTree: createElement("main", null, "ok"),
        headElements,
      })).text();
      for (const documentHtml of [html, streamedHtml]) {
        const scripts = [...documentHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
        expect(scripts).toHaveLength(1);
        expect(documentHtml.indexOf("data-rbssr-head-start")).toBeGreaterThan(-1);
        expect(scripts[0]!.index!).toBeGreaterThan(documentHtml.indexOf("data-rbssr-head-start"));
        expect(scripts[0]!.index!).toBeLessThan(documentHtml.indexOf("data-rbssr-head-end"));
        expect(JSON.parse(scripts[0]![1]!)).toEqual(structured);
        expect(scripts[0]![1]).not.toContain("<");
        expect(documentHtml).toContain("<title>Structured data</title>");
        expect(documentHtml).not.toContain("<script>alert(1)</script>");
      }
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });

  it.each([undefined, "en", "fr", 'fr\" data-injected=\"yes<&'])(
    "escapes document language consistently in both renderers (%s)", async documentLang => {
      const payload = { ...basePayload, documentLang };
      const options = { payload, assets: { css: [] }, routerSnapshot: { pages: [], assets: {} } };
      const html = renderDocument({ ...options, appMarkup: "<main>ok</main>", headMarkup: "" });
      const streamedHtml = await new Response(await renderDocumentStream({
        ...options,
        appTree: createElement("main", null, "ok"),
        headElements: [],
      })).text();
      const expected = `<html lang="${Bun.escapeHTML(documentLang ?? "en")}">`;
      expect(html).toContain(expected);
      expect(streamedHtml).toContain(expected);
      expect(html).not.toContain('lang="fr" data-injected=');
      expect(streamedHtml).not.toContain('lang="fr" data-injected=');
    },
  );

  it("orders head elements root -> layouts -> route, normalizes title children, and keeps only the deepest title", () => {
    const markup = renderToStaticMarkup(
      createElement("div", null, collectHeadElements(modules, basePayload)),
    );

    expect(markup).not.toContain("<title>Root Title</title>");
    expect(markup).toContain('name="description" content="root-description"');
    expect(markup).toContain('property="layout:flag" content="on"');
    expect(markup).toContain('name="keywords" content="layout,docs"');
    expect(markup).toContain("<title>Route 7</title>");
    expect(markup.indexOf("root-description")).toBeLessThan(markup.indexOf("layout:flag"));
    expect(markup.indexOf("layout:flag")).toBeLessThan(markup.indexOf("Route 7"));
  });

  it("keeps only the deepest meta value for the same name or property", () => {
    const markup = renderToStaticMarkup(
      createElement("div", null, collectHeadElements({
        root: {
          default: () => null,
          head: () => createElement(Fragment, null,
            createElement("meta", { name: "description", content: "root-head-description" }),
            createElement("meta", { property: "og:title", content: "root-og-title" }),
          ),
          meta: () => ({
            description: "root-description",
            robots: "index,follow",
          }),
        },
        layouts: [
          {
            default: () => null,
            meta: () => ({
              description: "layout-description",
            }),
          },
        ],
        route: {
          default: () => null,
          head: () => createElement(Fragment, null,
            createElement("meta", { property: "og:title", content: "route-og-title" }),
          ),
          meta: () => ({
            description: "route-description",
          }),
        },
      }, basePayload)),
    );

    expect(markup).not.toContain('content="root-head-description"');
    expect(markup).not.toContain('content="root-description"');
    expect(markup).not.toContain('content="layout-description"');
    expect(markup).toContain('name="description" content="route-description"');
    expect(markup).toContain('name="robots" content="index,follow"');
    expect(markup).not.toContain('content="root-og-title"');
    expect(markup).toContain('property="og:title" content="route-og-title"');
  });

  it("keeps the root title when nested modules do not provide one", () => {
    const markup = renderToStaticMarkup(
      createElement("div", null, collectHeadElements({
        ...modules,
        route: {
          default: () => null,
          meta: () => ({ robots: "index,follow" }),
        },
      }, basePayload)),
    );

    expect(markup).toContain("<title>Root Title</title>");
    expect(markup).not.toContain("<title>Route 7</title>");
  });

  it("deduplicates title elements even when parent modules return fragments", () => {
    const markup = renderToStaticMarkup(
      createElement("div", null, collectHeadElements({
        root: {
          default: () => null,
          head: () => createElement(Fragment, null,
            createElement("title", null, "Root Title"),
            createElement("meta", { name: "description", content: "root-description" }),
          ),
        },
        layouts: [],
        route: {
          default: () => null,
          head: () => createElement("title", null, "Route Title"),
        },
      }, basePayload)),
    );

    expect(markup).not.toContain("<title>Root Title</title>");
    expect(markup).toContain("<title>Route Title</title>");
    expect(markup).toContain('name="description" content="root-description"');
  });

  it("keeps streamed and string documents aligned on title, payload, router snapshot, and scripts", async () => {
    const headMarkup = collectHeadMarkup(modules, basePayload);
    const headElements = collectHeadElements(modules, basePayload);
    const routerSnapshot = {
      pages: [],
      assets: {},
      devVersion: 4,
    };
    const assets = {
      script: "/client/route__index.js",
      css: ["/client/route__index.css"],
      devVersion: 4,
    };

    const html = renderDocument({
      appMarkup: "<main>ok</main>",
      payload: basePayload,
      assets,
      headMarkup,
      routerSnapshot,
    });
    const stream = await renderDocumentStream({
      appTree: createElement("main", null, "ok"),
      payload: basePayload,
      assets,
      headElements,
      routerSnapshot,
      deferredSettleEntries: [],
    });
    const streamedHtml = await new Response(stream).text();

    for (const fragment of [
      "<title>Route 7</title>",
      "__RBSSR_PAYLOAD__",
      "__RBSSR_ROUTER__",
      "window.__RBSSR_DEFERRED__",
      "/client/route__index.css?v=4",
      "/client/route__index.js?v=4",
    ]) {
      expect(html).toContain(fragment);
      expect(streamedHtml).toContain(fragment);
    }

    expect(html).not.toContain("<title>Root Title</title>");
    expect(streamedHtml).not.toContain("<title>Root Title</title>");
  });
});
