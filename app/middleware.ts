import type { Middleware } from 'react-bun-ssr/route';
import { normalizeCanonicalPathname } from './lib/site';

export const middleware: Middleware = async (ctx, next) => {
  if (ctx.url.hostname === 'www.react-bun-ssr.dev') {
    return Response.redirect(`https://react-bun-ssr.dev${ctx.url.pathname}${ctx.url.search}`, 308);
  }
  const canonicalPathname = normalizeCanonicalPathname(ctx.url.pathname);
  if (ctx.url.pathname !== '/' && canonicalPathname !== ctx.url.pathname) {
    const location = `${canonicalPathname}${ctx.url.search}`;
    return Response.redirect(location, 308);
  }

  const response = await next();
  if (response.headers.get('content-type')?.includes('text/html')) {
    // Intermediaries must not rewrite the scripts that hydrate streamed React HTML.
    response.headers.append('cache-control', 'no-transform');
  }
  response.headers.set('x-global-middleware', 'true');
  return response;
};
