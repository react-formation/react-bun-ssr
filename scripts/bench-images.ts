// Keep the driver fixed. Set BENCH_BUN to the absolute path of the runtime under test.
import path from "node:path";
import { createServer } from "../framework/runtime/server";
import { createTempDirRegistry } from "../tests/framework/helpers/temp-dir";

const runtime = process.env.BENCH_BUN || process.execPath;
const formats = ["jpeg", "png", "webp", "avif"] as const;

async function measure(publicDir: string, format: typeof formats[number]) {
  const child = Bun.spawn([runtime, import.meta.path, "--serve", publicDir], {
    stdout: "pipe", stderr: "inherit", env: { ...process.env, NODE_ENV: "production" },
  });
  const timeout = setTimeout(() => child.kill(), 60_000);
  try {
    let line = "";
    for await (const chunk of child.stdout.pipeThrough(new TextDecoderStream())) {
      line += chunk;
      if (line.includes("\n")) break;
    }
    const server = JSON.parse(line);
    const url = new URL("/_rbssr/image?src=/source.png&w=320&fit=inside&q=80&format=" + format, server.url);
    async function request() {
      const start = performance.now();
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      const bytes = await response.bytes();
      const ms = performance.now() - start;
      if (response.status !== 200 || response.headers.get("content-type") !== "image/" + format
        || !response.headers.get("cache-control")?.includes("immutable")) {
        throw new Error(`${format}: unexpected HTTP ${response.status} or headers`);
      }
      return { bytes, ms };
    }

    const first = await request();
    const image = new Bun.Image(first.bytes);
    const meta = await image.metadata();
    if (meta.width !== 320 || meta.height !== 160 || meta.format !== format) {
      throw new Error(`Unexpected ${format} output: ${JSON.stringify(meta)}`);
    }
    // Force pixel decoding outside the measured interval.
    await image.resize(1).png().bytes();
    for (let i = 0; i < 20; i++) await request();
    const times = [];
    for (let i = 0; i < 100; i++) times.push((await request()).ms);
    times.sort((a, b) => a - b);
    child.kill();
    await child.exited;
    const usage = child.resourceUsage()!;
    console.log(JSON.stringify({
      bun: server.bun, backend: server.backend, ...meta, bytes: first.bytes.length,
      firstMs: first.ms, p50Ms: times[49], p95Ms: times[94],
      cpuUs: Number(usage.cpuTime.total), peakRss: usage.maxRSS,
    }));
  } finally {
    clearTimeout(timeout);
    if (child.exitCode === null && !child.killed) child.kill();
    await child.exited;
  }
}

if (Bun.argv[2] === "--serve") {
  const app = createServer({ mode: "production", publicDir: Bun.argv[3] });
  const listener = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: app.fetch });
  console.log(JSON.stringify({ url: listener.url.href, bun: Bun.version, backend: Bun.Image.backend }));
} else {
  const dirs = createTempDirRegistry();
  try {
    const publicDir = await dirs.create("rbssr-bench-images");
    // Synthetic 8x4 checkerboard with red and green gradients.
    const pixels = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAASklEQVR4nA3LQQ0AQQgEwXaCk0UJTghGcEKCENTM3b8KwNCDQAmNBg6By5znCidd7Yzr/PeFlV4RpSy6NMXVP1a2vFUsueplVrd83N4pUWwAeGwAAAAASUVORK5CYII=", "base64");
    await new Bun.Image(pixels).resize(960).png().write(path.join(publicDir, "source.png"));
    for (const format of formats) await measure(publicDir, format);
  } finally {
    await dirs.cleanup();
  }
}
