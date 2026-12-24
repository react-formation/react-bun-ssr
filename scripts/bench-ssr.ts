// One production round. Alternate checkouts and keep the client Bun fixed via BENCH_BUN (server path).
import path from "node:path";
import { writeFixtureFiles } from "../tests/framework/helpers/fixture-app";
import { createTempDirRegistry } from "../tests/framework/helpers/temp-dir";

const bun = process.env.BENCH_BUN || process.execPath;
const encoding = Bun.argv.includes("--gzip") ? "gzip" : "identity";
const temp = createTempDirRegistry();
const release = Promise.withResolvers<void>();
const gate = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch() {
    await release.promise;
    return new Response("gated");
  },
});

async function request(base: string, route: string, hold = false) {
  const start = performance.now();
  const response = await fetch(new URL(route, base), {
    headers: { "accept-encoding": encoding, ...(hold ? { "x-hold-shell": "1" } : {}) },
    decompress: false,
    signal: AbortSignal.timeout(5000),
  });
  const headers = performance.now() - start;
  const actual = response.headers.get("content-encoding") ?? "identity";
  if (response.status !== 200 || actual !== encoding || !response.body) {
    throw new Error(`${route} returned ${response.status} ${actual}, expected 200 ${encoding}`);
  }
  let shell = 0;
  let text = "";
  const [wire, payload] = response.body.tee();
  const raw = new Response(payload);
  const decoded = actual === "gzip" ? wire.pipeThrough(new DecompressionStream("gzip")) : wire;
  for await (const chunk of decoded.pipeThrough(new TextDecoderStream())) {
    text += chunk;
    if (!shell && text.includes("<h1>Benchmark shell</h1>")) {
      shell = performance.now() - start;
      if (hold) release.resolve();
    }
  }
  const end = performance.now() - start;
  if (route === "/") {
    if (!shell || !text.includes(hold ? "<p>gated</p>" : "<p>resolved</p>") || !text.includes("</html>")) {
      throw new Error("Missing shell, deferred content or document end");
    }
  } else if (JSON.parse(text).data !== "example".repeat(1024)) {
    throw new Error("Unexpected JSON response");
  }
  return { headers, shell, end, bytes: (await raw.bytes()).length };
}

async function measure(base: string, route: string, concurrency: number) {
  const samples: Awaited<ReturnType<typeof request>>[] = [];
  for (let i = 0; i < 20; i++) await request(base, route);
  const start = performance.now();
  let next = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next++ < 100) samples.push(await request(base, route));
  }));
  const rps = 100000 / (performance.now() - start);
  function percentiles(metric: keyof Awaited<ReturnType<typeof request>>) {
    const values = samples.map(sample => sample[metric]).sort((a, b) => a - b);
    return [values[49], values[94]];
  }
  return {
    route, concurrency, rps, bodyBytes: percentiles("bytes"),
    headersMs: percentiles("headers"), shellMs: route === "/" ? percentiles("shell") : undefined,
    endMs: percentiles("end"),
  };
}

async function benchmark() {
  const fixture = path.resolve(import.meta.dir, "../tests/framework/fixtures/bun-ssr");
  const files: Record<string, Blob> = {};
  for await (const name of new Bun.Glob("**/*").scan({ cwd: fixture, onlyFiles: true })) {
    files[name] = Bun.file(path.join(fixture, name));
  }
  const cwd = await temp.create("rbssr-bench");
  await writeFixtureFiles(cwd, files);
  // The renderer and fixture must share a React dispatcher.
  const root = path.resolve(import.meta.dir, "..");
  const modules = path.join(cwd, "node_modules");
  await Bun.$`mkdir -p ${modules}`;
  for (const pkg of ["react", "react-dom", "react-bun-ssr"]) {
    const source = pkg === "react-bun-ssr" ? root : path.join(root, "node_modules", pkg);
    await Bun.$`ln -s ${source} ${path.join(modules, pkg)}`;
  }
  const env = { ...process.env, NODE_ENV: "production", BENCH_GATE: gate.url.href, BENCH_GZIP: encoding === "gzip" ? "1" : "" };
  const cli = path.resolve(import.meta.dir, "../bin/rbssr.ts");
  const build = Bun.spawnSync([bun, cli, "build"], { cwd, env });
  if (build.exitCode) throw new Error(build.stderr.toString());
  const server = Bun.spawn([bun, "dist/server/server.mjs"], { cwd, env, stdout: "pipe", stderr: "inherit" });
  const results = [];
  const timeout = setTimeout(() => server.kill(), 10000);
  try {
    let output = "";
    for await (const chunk of server.stdout.pipeThrough(new TextDecoderStream())) {
      output += chunk;
      if (output.includes("\n")) break;
    }
    clearTimeout(timeout);
    const base = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    if (!base) throw new Error(`Listener failed: ${output}`);
    const probe = await request(base, "/", true);
    for (const route of ["/", "/api/data"]) {
      for (const concurrency of [1, 16]) results.push(await measure(base, route, concurrency));
    }
    return { probe, results };
  } finally {
    clearTimeout(timeout);
    server.kill();
    await server.exited;
    const usage = server.resourceUsage()!;
    console.log(JSON.stringify({
      client: Bun.version, server: Bun.spawnSync([bun, "--version"]).stdout.toString().trim(),
      encoding, cpuUs: Number(usage.cpuTime.total), peakRss: usage.maxRSS,
    }));
  }
}

try {
  console.log(JSON.stringify(await benchmark()));
} finally {
  release.resolve();
  gate.stop(true);
  await temp.cleanup();
}
