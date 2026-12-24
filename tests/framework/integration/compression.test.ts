import path from "node:path";
import { afterEach, expect, it } from "bun:test";
import { compressResponse, selectEncoding } from "../../../framework/runtime/compression.server";
import { resolveConfig } from "../../../framework/runtime/config";
import { createRequestExecutor } from "../../../framework/runtime/request-executor";
import { createServer } from "../../../framework/runtime/server";
import { precompressClientAssets } from "../../../framework/runtime/build-tools";
import { createTempDirRegistry } from "../helpers/temp-dir";
import { writeFixtureFiles } from "../helpers/fixture-app";

const dirs = createTempDirRegistry();
afterEach(() => dirs.cleanup());

it("negotiates available codings and validates exact path opt-ins", () => {
  expect(() => resolveConfig({ compression: { paths: ["/**"] } })).toThrow("exact paths");
  expect(selectEncoding(null, ["gzip"])).toBe("identity");
  expect(selectEncoding("gzip;q=0, *;q=1", ["br", "gzip"])).toBe("br");
  expect(selectEncoding("gzip;q=0, *;q=1", ["gzip"])).toBe("identity");
  expect(selectEncoding("br;q=0.1, GZIP; q=0.5", ["br", "gzip"])).toBe("gzip");
  expect(selectEncoding("gzip;q=0.1, identity;q=1", ["gzip"])).toBe("identity");
  expect(selectEncoding("*;q=0", ["gzip"])).toBeNull();
  expect(selectEncoding("gzip;q=9, identity;q=0", ["gzip"])).toBeNull();
});

it("preserves private, internal, ranged and pre-encoded responses", () => {
  function check(request: RequestInit, headers: Record<string, string>, url = "/") {
    const req = new Request("http://localhost" + url, request);
    req.headers.set("accept-encoding", "gzip");
    const result = compressResponse(req, new Response("a".repeat(4096), {
      headers: { "content-type": "application/json", ...headers },
    }), ["/", "/_rbssr/transition"]);
    expect(result.headers.get("content-encoding")).toBe(headers["content-encoding"] ?? null);
  }
  for (const key of ["cookie", "authorization", "range", "upgrade"]) check({ headers: { [key]: "x" } }, {});
  check({ method: "POST" }, {});
  check({}, {}, "/?name=reflected");
  check({}, {}, "/_rbssr/transition");
  check({}, {}, "/other");
  check({}, { "content-type": "text/event-stream" });
  check({}, { "content-encoding": "br" });
  check({}, { "cache-control": "private" });
  check({}, { "cache-control": "no-store" });
  check({}, { "set-cookie": "secret=1" });
  check({}, { "content-length": "512" });
});

it("streams a decodable shell, preserves Vary and propagates cancellation", async () => {
  const cancelled = Promise.withResolvers<void>();
  const source = new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode("shell")); },
    cancel() { cancelled.resolve(); },
  });
  const req = new Request("http://localhost/", { headers: { "accept-encoding": "gzip" } });
  const res = compressResponse(req, new Response(source, {
    headers: { "content-type": "text/html", vary: "Origin", "cache-control": "no-transform",
      "content-length": "3000", etag: '"original"' },
  }), ["/"]);
  expect(res.headers.get("vary")).toBe("Origin, Accept-Encoding");
  expect(res.headers.get("cache-control")).toBe("no-transform");
  expect(res.headers.get("etag")).toBe('W/"original"');
  expect(res.headers.has("content-length")).toBe(false);
  const reader = res.body!.pipeThrough(new DecompressionStream("gzip")).getReader();
  expect(new TextDecoder().decode((await reader.read()).value)).toBe("shell");
  await reader.cancel();
  await cancelled.promise;
});

it("serves only indexed variants over HTTP, respecting HEAD, ranges and missing files", async () => {
  const cwd = await dirs.create("rbssr-wire");
  const config = resolveConfig({ mode: "production", compression: { precompress: true } }, cwd);
  const name = "app-12345678.css";
  const css = ".example{color:green}".repeat(500);
  await writeFixtureFiles(cwd, { ["dist/client/" + name]: css });
  const precompressed = await precompressClientAssets(config);
  const runtimeOptions = { buildManifest: { version: "1", generatedAt: "", routes: {}, precompressed } };
  const server = createRequestExecutor({ config, runtimeOptions, servePrecompressed: true });
  const listener = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: server.fetch });
  const url = new URL("/client/" + name, listener.url);
  const get = (accept: string, method = "GET", headers = {}) => fetch(url, {
    method, headers: { "accept-encoding": accept, ...headers }, decompress: false,
  });
  try {
    const embedded = createServer({ mode: "production", distDir: config.distDir, compression: { precompress: true } }, runtimeOptions);
    const raw = await embedded.fetch(new Request(url, { headers: { "accept-encoding": "br" } }));
    expect(await raw.text()).toBe(css);
    for (const encoding of ["br", "gzip", "identity"]) {
      const response = await get(encoding);
      expect(response.headers.get("content-encoding")).toBe(encoding === "identity" ? null : encoding);
      expect(response.headers.get("vary")).toContain("Accept-Encoding");
      expect(response.headers.get("cache-control")).toContain("immutable");
      expect(response.headers.get("content-type")).toContain("text/css");
      const body = encoding === "identity" ? response : new Response(response.body!.pipeThrough(
        new DecompressionStream((encoding === "br" ? "brotli" : "gzip") as CompressionFormat),
      ));
      expect(await body.text()).toBe(css);
    }
    const head = await get("br, gzip", "HEAD");
    expect(head.headers.get("content-encoding")).toBe("br");
    expect(await head.text()).toBe("");
    const range = await get("gzip", "GET", { range: "bytes=0-4" });
    expect(range.headers.has("content-encoding")).toBe(false);
    expect(await range.text()).toBe(css.slice(0, 5));
    expect((await get("identity;q=0")).status).toBe(406);
    await Bun.file(path.join(cwd, "dist/precompressed", name + ".br")).delete();
    expect((await get("br, gzip")).headers.get("content-encoding")).toBe("gzip");
    expect(await (await get("br")).text()).toBe(css);
  } finally {
    await listener.stop(true);
  }
});

it("does not relabel a cached identity body when a 304 omits its length", () => {
  const request = new Request("http://localhost/", { headers: { "accept-encoding": "gzip" } });
  const original = new Response("{}", {
    headers: { "content-type": "application/json", "content-length": "2", etag: '"a"' },
  });
  const cached = compressResponse(request, original, ["/"]);
  expect(cached.headers.has("content-encoding")).toBe(false);
  const validated = compressResponse(request, new Response(null, {
    status: 304, headers: { etag: '"a"' },
  }), ["/"]);
  expect(validated.status).toBe(304);
  expect(validated.headers.has("content-encoding")).toBe(false);
  expect(validated.headers.get("etag")).toBe('"a"');
  expect(validated.headers.get("vary")).toBe("Accept-Encoding");
});
