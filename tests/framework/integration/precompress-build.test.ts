import path from "node:path";
import { afterEach, expect, it } from "bun:test";
import type { BuildManifest } from "../../../framework/runtime/types";
import { createFixtureApp } from "../helpers/fixture-app";
import { runProcess } from "../helpers/process";
import { createTempDirRegistry } from "../helpers/temp-dir";

const dirs = createTempDirRegistry();
afterEach(() => dirs.cleanup());

it("builds private compressed variants only for emitted bundles and clears them on rebuild", async () => {
  const root = await createFixtureApp(dirs, {
    "rbssr.config.ts": "export default { compression: { precompress: true } };",
    "app/root.tsx": 'import "./root.css"; export default function Root(){ return <main/>; }',
    "app/root.css": Array.from({ length: 60 }, (_, i) => `.item${i}{width:${i}px}`).join("\n"),
    "app/routes/index.tsx": "export default function Index(){ return <p>home</p>; }",
    "app/routes/about.tsx": "export default function About(){ return <p>about</p>; }",
    "app/public/fake-123456.js": "public".repeat(500),
  });
  const build = () => runProcess({
    cmd: ["bun", path.resolve(import.meta.dir, "../../../bin/rbssr.ts"), "build"],
    cwd: root,
  });
  const manifest = (): Promise<BuildManifest> => Bun.file(path.join(root, "dist/manifest.json")).json();
  const result = await build();
  expect(result.exitCode, result.stderr).toBe(0);
  const { precompressed, routes } = await manifest();
  expect(precompressed?.["/client/fake-123456.js"]).toBeUndefined();
  expect(precompressed?.[routes.index!.css[0]!]).toEqual(["br", "gzip"]);
  const chunk = Object.keys(precompressed!).find(key => key.startsWith("/client/chunk-"));
  expect(chunk).toBeDefined();
  expect(precompressed?.[chunk!]).toEqual(["br", "gzip"]);
  for (const [url, encodings] of Object.entries(precompressed!)) {
    const original = await Bun.file(path.join(root, "dist", url)).bytes();
    for (const encoding of encodings) {
      const ext = encoding === "br" ? ".br" : ".gz";
      const file = Bun.file(path.join(root, "dist/precompressed", path.basename(url) + ext));
      expect(file.size).toBeLessThan(original.length);
      expect(await Bun.file(path.join(root, "dist", url + ext)).exists()).toBe(false);
      const format = encoding === "br" ? "brotli" : "gzip";
      const stream = file.stream().pipeThrough(new DecompressionStream(format as CompressionFormat));
      expect(await new Response(stream).bytes()).toEqual(original);
    }
  }

  const name = path.basename(chunk!);
  await Bun.write(path.join(root, "app/public", name), "collision");
  const conflict = await build();
  expect(conflict.exitCode).not.toBe(0);
  expect(conflict.stderr).toContain("Public file conflicts with generated client asset");

  await Bun.file(path.join(root, "app/public", name)).delete();
  await Bun.write(path.join(root, "rbssr.config.ts"), "export default {};");
  expect((await build()).exitCode).toBe(0);
  expect((await manifest()).precompressed).toBeUndefined();
  expect(await Bun.file(path.join(root, "dist/precompressed", name + ".br")).exists()).toBe(false);
});
