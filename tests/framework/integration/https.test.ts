import path from "node:path";
import { afterEach, expect, it } from "bun:test";
import { resolveConfig } from "../../../framework/runtime/config";
import { startHttpServer } from "../../../framework/runtime/server";
import { createFixtureApp } from "../helpers/fixture-app";
import { runProcess } from "../helpers/process";
import { createTempDirRegistry } from "../helpers/temp-dir";

const dirs = createTempDirRegistry();
afterEach(() => dirs.cleanup());

it("rejects incomplete or unsafe listener settings before binding", () => {
  expect(() => resolveConfig({ http2: true })).toThrow("requires TLS");
  expect(() => resolveConfig({ tls: { key: "", cert: "cert.pem" } })).toThrow("file paths");
  expect(() => resolveConfig({ tls: { key: "app/public/key.pem", cert: "cert.pem" } })).toThrow("private key");
  expect(() => resolveConfig({ tls: { key: "dist/client/key.pem", cert: "cert.pem" } })).toThrow("private key");
  const tls = { key: "missing-key.pem", cert: "missing-cert.pem" };
  expect(() => startHttpServer({ config: { mode: "development", tls } })).toThrow("production mode");
  expect(() => startHttpServer({ config: { mode: "production", port: 0, tls } })).toThrow();
});

const curl = Bun.which("curl");
const hasHttp2 = curl && Bun.spawnSync([curl, "--version"]).stdout.toString().includes("HTTP2");
it.skipIf(!hasHttp2 || !Bun.which("openssl"))("negotiates h2 and HTTP/1.1 on one trusted HTTPS listener", async () => {
  const cwd = await createFixtureApp(dirs, {
    "rbssr.config.ts": `export default {
      host: "127.0.0.1", port: 0, http2: true,
      tls: { key: "key.pem", cert: "cert.pem" },
      compression: { paths: ["/api/data"] },
    };`,
    "app/root.tsx": "export default function Root(){ return <main/>; }",
    "app/routes/index.tsx": "export default function Index(){ return <p>home</p>; }",
    "app/routes/api/data.ts": 'export function GET(){ return Response.json({ data: "example".repeat(256) }); }',
  });
  const run = async (...cmd: string[]) => {
    const result = await runProcess({ cwd, cmd });
    expect(result.exitCode, result.stderr).toBe(0);
    return result.stdout;
  };

  // The production build must work before credentials are mounted.
  await run(process.execPath, path.resolve(import.meta.dir, "../../../bin/rbssr.ts"), "build");
  await run("openssl", "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1",
    "-nodes", "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1",
    "-keyout", "key.pem", "-out", "cert.pem");
  await run("openssl", "genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-out", "other.pem");
  const tls = { key: path.join(cwd, "other.pem"), cert: path.join(cwd, "cert.pem") };
  expect(() => startHttpServer({ config: { mode: "production", tls, http2: true, port: 0 } })).toThrow();

  const server = Bun.spawn([process.execPath, "dist/server/server.mjs"], { cwd, stdout: "pipe", stderr: "inherit" });
  const timeout = setTimeout(() => server.kill(), 10000);
  try {
    const { value } = await server.stdout.getReader().read();
    const log = new TextDecoder().decode(value);
    const base = log.match(/https:\/\/127\.0\.0\.1:\d+/)?.[0];
    expect(base, log).toBeDefined();
    for (const protocol of ["2", "1.1"]) {
      const body = await run("curl", "--silent", "--show-error", "--fail", "--max-time", "3", "--noproxy", "*",
        "--http" + protocol, "--cacert", "cert.pem", "--compressed", "-H", "Accept-Encoding: gzip",
        "--dump-header", "headers.txt", base + "/api/data");
      const headers = await Bun.file(path.join(cwd, "headers.txt")).text();
      expect(headers.startsWith("HTTP/" + protocol + " 200")).toBe(true);
      expect(headers.toLowerCase()).toContain("content-encoding: gzip");
      expect(JSON.parse(body)).toEqual({ data: "example".repeat(256) });
    }
  } finally {
    clearTimeout(timeout);
    server.kill();
    await server.exited;
  }
}, 15000);
