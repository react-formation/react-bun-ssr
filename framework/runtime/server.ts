import { compressResponse } from "./compression.server";
import { resolveConfig } from "./config";
import { createRequestExecutor } from "./request-executor";
import type { FrameworkConfig, ServerRuntimeOptions } from "./types";

export { toClientRouteSnapshots } from "./request-executor";

export function createServer(
  config: FrameworkConfig = {},
  runtimeOptions: ServerRuntimeOptions = {},
): { fetch(req: Request): Promise<Response> } {
  const resolvedConfig = resolveConfig(config);
  return createRequestExecutor({
    config: resolvedConfig,
    runtimeOptions: {
      ...config.runtimeOptions,
      ...runtimeOptions,
    },
  });
}

export function startHttpServer(options: {
  config: FrameworkConfig;
  runtimeOptions?: ServerRuntimeOptions;
}): void {
  const resolved = resolveConfig(options.config);

  const { tls, http2 } = options.config;
  if (tls && resolved.mode !== "production") {
    throw new Error("[rbssr] TLS requires production mode in startHttpServer.");
  }
  if (http2 && !Bun.semver.satisfies(Bun.version, ">=1.4.1")) {
    throw new Error("[rbssr] HTTP/2 requires Bun 1.4.1 or later.");
  }

  const compression = resolved.mode === "production" ? options.config.compression : undefined;
  const server = createRequestExecutor({
    config: resolved,
    runtimeOptions: { ...options.config.runtimeOptions, ...options.runtimeOptions },
    servePrecompressed: compression?.precompress,
  });
  const paths = compression?.paths;
  const bunServer = Bun.serve({
    port: resolved.port,
    hostname: resolved.host,
    tls: tls ? { key: Bun.file(tls.key), cert: Bun.file(tls.cert) } : undefined,
    http2,
    fetch: paths?.length
      ? async (request: Request) => compressResponse(request, await server.fetch(request), paths)
      : server.fetch,
    development: resolved.mode === "development",
  });

  // eslint-disable-next-line no-console
  console.log(`[react-bun-ssr] listening on ${bunServer.url}`);
}
