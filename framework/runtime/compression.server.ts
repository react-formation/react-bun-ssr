// CompressionStream has no sync flush. A deferred shell must be decodable before EOF.
import path from "node:path";
import { statPath } from "./io";
import { ensureWithin } from "./utils";
import { Duplex } from "node:stream";
import { constants, createGzip } from "node:zlib";

type Coding = "gzip" | "br";

export function selectEncoding(value: string | null, available: Coding[]): Coding | "identity" | null {
  const qualities = new Map<string, number>();
  for (const item of value?.toLowerCase().split(",") ?? []) {
    const [name, ...params] = item.trim().split(/\s*;\s*/);
    if (!name) continue;
    const quality = /^q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.exec(params.join(";"));
    qualities.set(name, params.length ? Number(quality?.[1] ?? 0) : 1);
  }
  const wildcard = qualities.get("*");
  let best = qualities.get("identity") ?? 0;
  let coding: Coding | "identity" | null = (qualities.get("identity") ?? wildcard) === 0 ? null : "identity";
  for (const candidate of available) {
    const q = qualities.get(candidate) ?? wildcard ?? 0;
    if (q > 0 && (q > best || (q === best && coding === "identity"))) {
      best = q;
      coding = candidate;
    }
  }
  return coding;
}

function varyByEncoding(headers: Headers): void {
  if (!headers.get("vary")?.split(",").some(key => ["*", "accept-encoding"].includes(key.trim().toLowerCase()))) {
    headers.append("vary", "Accept-Encoding");
  }
}

function encodedHeaders(headers: Headers, coding: Coding): void {
  headers.set("content-encoding", coding);
  for (const name of ["content-length", "accept-ranges", "content-md5", "content-digest", "repr-digest"]) {
    headers.delete(name);
  }
  const etag = headers.get("etag");
  if (etag?.startsWith('"')) headers.set("etag", "W/" + etag);
}

export function compressResponse(request: Request, response: Response, paths: readonly string[]): Response {
  const url = new URL(request.url);
  if (!paths.includes(url.pathname) || url.search || /^\/(?:__?rbssr|client)\//.test(url.pathname)) return response;
  const headers = new Headers(response.headers);
  const type = headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (!["GET", "HEAD"].includes(request.method) || ![200, 304].includes(response.status)
    || request.headers.has("upgrade") || headers.has("content-encoding") || headers.has("content-range")
    || (type !== "text/html" && type !== "application/json" && response.status !== 304)) {
    return response;
  }

  varyByEncoding(headers);
  // A 304 may omit the length and type that selected the cached representation.
  if (response.status === 304) return new Response(null, { status: 304, statusText: response.statusText, headers });
  const excluded = ["range", "cookie", "authorization", "proxy-authorization"].some(key => request.headers.has(key))
    || headers.has("set-cookie") || /\b(private|no-store)\b/i.test(headers.get("cache-control") ?? "");
  const accept = request.headers.get("accept-encoding");
  const small = headers.has("content-length") && Number(headers.get("content-length")) < 1024;
  const preferIdentity = small && selectEncoding(accept, []) === "identity";
  const coding = selectEncoding(accept, excluded || preferIdentity ? [] : ["gzip"]);
  if (!coding) {
    void response.body?.cancel().catch(() => {});
    return new Response(null, { status: 406, headers: { vary: "Accept-Encoding", "cache-control": "no-store" } });
  }
  let body = response.body;
  if (coding === "gzip") {
    encodedHeaders(headers, coding);
    if (body && request.method !== "HEAD") {
      const gzip = createGzip({ level: 4, flush: constants.Z_SYNC_FLUSH });
      body = body.pipeThrough(Duplex.toWeb(gzip) as unknown as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array>);
    }
  }
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

export async function serveVariant(
  request: Request,
  original: Response,
  distDir: string,
  relative: string,
  variants: Coding[],
): Promise<Response> {
  varyByEncoding(original.headers);
  const accept = request.headers.get("accept-encoding");
  const available = request.headers.has("range") ? [] : [...variants];
  while (true) {
    const coding = selectEncoding(accept, available);
    if (coding === "identity") return original;
    if (!coding) return new Response(null, { status: 406, headers: { vary: "Accept-Encoding" } });
    const suffix = coding === "br" ? ".br" : ".gz";
    const filePath = ensureWithin(path.join(distDir, "precompressed"), relative + suffix);
    if (filePath && (await statPath(filePath))?.isFile()) {
      const file = Bun.file(filePath);
      const headers = original.headers;
      encodedHeaders(headers, coding);
      headers.set("content-length", String(file.size));
      if (!headers.has("content-type")) {
        headers.set("content-type", relative.endsWith(".css") ? "text/css" : "text/javascript");
      }
      return new Response(request.method === "HEAD" ? null : file, { headers });
    }
    available.splice(available.indexOf(coding), 1);
  }
}
