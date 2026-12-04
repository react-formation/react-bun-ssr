import path from "node:path";
import { afterEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { ensureDir, existsPath, readText, statPath, writeText } from "../../../framework/runtime/io";
import { createFixtureApp } from "../helpers/fixture-app";
import { canListenOnLoopback, getAvailablePort, runProcess, spawnProcess, waitForHttpReady } from "../helpers/process";
import { createTempDirRegistry } from "../helpers/temp-dir";

const tempDirs = createTempDirRegistry();
const rbssrBinPath = path.resolve(import.meta.dir, "../../../bin/rbssr.ts");

let activeProcess: Bun.Subprocess | null = null;
const describeWhenLoopback = (await canListenOnLoopback()) ? describe : describe.skip;

setDefaultTimeout(40_000);

function linkDirectory(target: string, linkPath: string): void {
  const result = Bun.spawnSync({
    cmd: ["ln", "-s", target, linkPath],
    stdout: "pipe",
    stderr: "pipe",
  });

  if (result.exitCode !== 0) {
    const stderr = result.stderr.length > 0 ? new TextDecoder().decode(result.stderr).trim() : "";
    throw new Error(`Failed to create symlink ${linkPath} -> ${target}: ${stderr || result.exitCode}`);
  }
}

afterEach(async () => {
  if (activeProcess) {
    activeProcess.kill();
    await activeProcess.exited;
    activeProcess = null;
  }

  await tempDirs.cleanup();
});

describeWhenLoopback("CLI dev runtime", () => {
  it("keeps watched client entries intact and rebuilds after a production build", async () => {
    const port = await getAvailablePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const root = await createFixtureApp(tempDirs, {
      "rbssr.config.ts": `export default { appDir: "app", port: ${port} };`,
      "app/root.tsx": `export default function Root(){ return <main>root</main>; }`,
      "app/routes/index.tsx": `export default function Index(){ return <h1>before-build</h1>; }`,
    }, "rbssr-cli-dev-build-isolation");

    activeProcess = spawnProcess({
      cmd: ["bun", rbssrBinPath, "dev"],
      cwd: root,
      stdout: "ignore",
      stderr: "ignore",
    });
    await waitForHttpReady(baseUrl, { timeoutMs: 30_000, process: activeProcess });

    const entryPath = path.join(root, ".rbssr/generated/client-entries/route__index.tsx");
    const entryBefore = await statPath(entryPath);
    expect(entryBefore).not.toBeNull();
    const entrySource = await readText(entryPath);

    const buildResult = await runProcess({
      cmd: ["bun", rbssrBinPath, "build"],
      cwd: root,
    });
    if (buildResult.exitCode !== 0) {
      throw new Error(`rbssr build failed:\n${buildResult.stderr || buildResult.stdout}`);
    }

    const entryAfter = await statPath(entryPath);
    expect(entryAfter?.ino).toBe(entryBefore!.ino);
    expect(entryAfter?.mtimeMs).toBe(entryBefore!.mtimeMs);
    expect(await readText(entryPath)).toBe(entrySource);
    expect(await existsPath(path.join(root, "dist/manifest.json"))).toBe(true);

    await writeText(
      path.join(root, "app/routes/index.tsx"),
      `export default function Index(){ return <h1>after-build-edit</h1>; }`,
    );

    const startedAt = Date.now();
    while (Date.now() - startedAt < 10_000) {
      const script = await fetch(`${baseUrl}/__rbssr/client/route__index.js`).then(response => response.text());
      if (script.includes("after-build-edit")) {
        return;
      }
      await Bun.sleep(100);
    }
    throw new Error("Timed out waiting for client rebuild after production build");
  });

  it("starts without creating versioned server snapshots and can restart from existing generated entries", async () => {
    const port = await getAvailablePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const root = await createFixtureApp(tempDirs, {
      "rbssr.config.ts": `export default { appDir: "app", port: ${port} };`,
      "app/root.tsx": `export default function Root(){ return <main>root</main>; }`,
      "app/routes/index.tsx": `export default function Index(){ return <h1>home</h1>; }`,
    }, "rbssr-cli-dev-hot");

    activeProcess = spawnProcess({
      cmd: ["bun", rbssrBinPath, "dev"],
      cwd: root,
      stdout: "ignore",
      stderr: "ignore",
    });

    await waitForHttpReady(baseUrl, { timeoutMs: 30_000 });

    expect(await existsPath(path.join(root, ".rbssr/generated/dev/entry.ts"))).toBe(true);
    expect(await existsPath(path.join(root, ".rbssr/dev/server-snapshots"))).toBe(false);

    activeProcess.kill();
    await activeProcess.exited;
    activeProcess = null;

    activeProcess = spawnProcess({
      cmd: ["bun", rbssrBinPath, "dev"],
      cwd: root,
      stdout: "ignore",
      stderr: "ignore",
    });

    await waitForHttpReady(baseUrl, { timeoutMs: 30_000 });
  });

  it("starts when app/node_modules contains a linked framework cycle", async () => {
    const port = await getAvailablePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const root = await createFixtureApp(tempDirs, {
      "rbssr.config.ts": `export default { appDir: "app", port: ${port} };`,
      "app/root.tsx": `export default function Root(){ return <main>root</main>; }`,
      "app/routes/index.tsx": `export default function Index(){ return <h1>home</h1>; }`,
    }, "rbssr-cli-dev-linked-app");

    const appNodeModulesDir = path.join(root, "app/node_modules");
    await ensureDir(appNodeModulesDir);
    linkDirectory(root, path.join(appNodeModulesDir, "react-bun-ssr"));

    activeProcess = spawnProcess({
      cmd: ["bun", rbssrBinPath, "dev"],
      cwd: root,
      stdout: "ignore",
      stderr: "ignore",
    });

    await waitForHttpReady(baseUrl, { timeoutMs: 30_000 });
  });

  it("reloads server runtime when *.server route companions change", async () => {
    const port = await getAvailablePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const root = await createFixtureApp(tempDirs, {
      "rbssr.config.ts": `export default { appDir: "app", port: ${port} };`,
      "app/root.tsx": `
        import { Outlet } from "react-bun-ssr/route";
        export default function Root(){ return <main><Outlet /></main>; }
      `,
      "app/routes/index.tsx": `
        import { useLoaderData } from "react-bun-ssr/route";
        export default function Index(){
          const data = useLoaderData<{ message: string }>();
          return <h1>{data.message}</h1>;
        }
      `,
      "app/routes/index.server.tsx": `
        export function loader(){ return { message: "v1" }; }
      `,
    }, "rbssr-cli-dev-server-only-reload");

    activeProcess = spawnProcess({
      cmd: ["bun", rbssrBinPath, "dev"],
      cwd: root,
      stdout: "ignore",
      stderr: "ignore",
    });

    await waitForHttpReady(baseUrl, { timeoutMs: 30_000 });
    const firstHtml = await fetch(`${baseUrl}/`).then(response => response.text());
    expect(firstHtml).toContain("v1");

    await writeText(
      path.join(root, "app/routes/index.server.tsx"),
      `export function loader(){ return { message: "v2" }; }\n`,
    );

    const startedAt = Date.now();
    while (Date.now() - startedAt < 20_000) {
      const html = await fetch(`${baseUrl}/`).then(response => response.text());
      if (html.includes("v2")) {
        return;
      }
      await Bun.sleep(120);
    }

    throw new Error("Timed out waiting for server companion reload");
  });
});
