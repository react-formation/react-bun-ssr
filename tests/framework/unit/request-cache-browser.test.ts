import path from "node:path";
import { afterEach, describe, expect, it } from "bun:test";
import { createFixtureApp } from "../helpers/fixture-app";
import { createTempDirRegistry } from "../helpers/temp-dir";

const tempDirs = createTempDirRegistry();

afterEach(async () => {
  await tempDirs.cleanup();
});

describe("request cache browser build", () => {
  it("keeps react-bun-ssr/route importable and cache() usable in a browser bundle", async () => {
    const root = await createFixtureApp(
      tempDirs,
      {
        "app/entry.ts": `
          import { cache } from "react-bun-ssr/route";

          export const double = cache("test#double", (value: number) => value * 2);
        `,
      },
      "rbssr-request-cache-browser",
    );

    const outDir = path.join(root, "dist");
    const result = await Bun.build({
      entrypoints: [path.join(root, "app/entry.ts")],
      outdir: outDir,
      target: "browser",
      format: "esm",
    });

    expect(result.success).toBe(true);

    const outputPath = result.outputs.find(output => output.path.endsWith(".js"))?.path;
    expect(outputPath).toBeTruthy();

    // Importing the browser bundle must not construct AsyncLocalStorage at
    // module load (node:async_hooks resolves to {} for the browser target).
    const built = await import(outputPath!) as { double: (value: number) => number };
    expect(built.double(2)).toBe(4);
    expect(built.double(3)).toBe(6);
  });
});
