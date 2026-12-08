/**
 * The HTTP server: the API, the page, and its bundle.
 *
 * Built by a function over its dependencies, so the integration and e2e tiers start
 * one on a free port against a database of their own.
 */

import type { Database } from 'bun:sqlite';
import { resolve } from 'node:path';

import { LIMITS } from '../shared/wire.ts';
import { createApi, fail } from './api.ts';
import { createLimiter } from './auth.ts';
import type { Config } from './config.ts';
import { securityHeaders, withHeaders } from './headers.ts';
import { createStore } from './store.ts';

const ROOT = resolve(import.meta.dir, '../..');

export interface ServerOptions {
  readonly config: Config;
  readonly db: Database;
  /** 0 for a free port. Defaults to the configured one. */
  readonly port?: number;
  /** Where the built bundle is; the tests point it at their own build. */
  readonly distDir?: string;
}

export function createServer(options: ServerOptions) {
  const { config, db } = options;
  const dist = options.distDir ?? resolve(ROOT, 'dist');
  const publicDir = resolve(ROOT, 'public');
  const headers = securityHeaders(config.production);

  /*
   * Static files, gzipped for a client that takes it: the bundle is a third of its size
   * compressed, which on a phone's data is most of the wait. Compressed once per version
   * of the file, keyed by its modification time, so a rebuild is picked up without a restart.
   */
  const gzipped = new Map<string, { mtime: number; bytes: Uint8Array<ArrayBuffer> }>();
  const file =
    (path: string, type: string, cache: string) =>
    async (req: Request): Promise<Response> => {
      const f = Bun.file(path);
      if (!(await f.exists())) return fail(503, `missing ${path}: run \`bun run build\``);
      const headers: Record<string, string> = { 'Content-Type': type, 'Cache-Control': cache, Vary: 'Accept-Encoding' };
      if (!/\bgzip\b/.test(req.headers.get('accept-encoding') ?? '')) return new Response(f, { headers });
      let entry = gzipped.get(path);
      if (entry?.mtime !== f.lastModified) {
        entry = { mtime: f.lastModified, bytes: Bun.gzipSync(await f.bytes()) as Uint8Array<ArrayBuffer> };
        gzipped.set(path, entry);
      }
      return new Response(entry.bytes, { headers: { ...headers, 'Content-Encoding': 'gzip' } });
    };

  /* The page itself is never cached, so a deploy reaches the phone on its next load; the
     bundle is revalidated each time for the same reason, at the cost of one 304. */
  const page = file(resolve(publicDir, 'index.html'), 'text/html; charset=utf-8', 'no-cache');

  let server: ReturnType<typeof Bun.serve> | undefined;
  const api = createApi({
    config,
    store: createStore(db),
    limiter: createLimiter(config.maxAttemptsPerMinute),
    /* Behind a reverse proxy every request has the proxy's address, so the limit is then
       shared by everyone; with two users that is a minute's wait, not a lockout. */
    ip: (req) => server?.requestIP(req)?.address ?? 'unknown',
  });

  type Route = (req: never) => Response | Promise<Response>;
  /* Bun.serve has no middleware, so the headers go on by wrapping every handler once here. */
  const secured = <T extends Route>(handler: T): T =>
    (async (req: never) => withHeaders(await handler(req), headers)) as T;
  const secureRoutes = <R extends Record<string, Route | Record<string, Route>>>(routes: R): R =>
    Object.fromEntries(
      Object.entries(routes).map(([path, route]) => [
        path,
        typeof route === 'function'
          ? secured(route)
          : Object.fromEntries(Object.entries(route).map(([method, h]) => [method, secured(h)])),
      ]),
    ) as R;

  server = Bun.serve({
    port: options.port ?? config.port,
    /* One audio upload plus headroom; Bun refuses anything larger before it is read. */
    maxRequestBodySize: LIMITS.maxAudioBytes + 64 * 1024,
    development: !config.production,
    routes: secureRoutes({
      ...api,
      '/': page,
      '/app.js': file(resolve(dist, 'app.js'), 'text/javascript; charset=utf-8', 'no-cache'),
      '/app.js.map': file(resolve(dist, 'app.js.map'), 'application/json', 'no-cache'),
      '/favicon.svg': file(resolve(publicDir, 'favicon.svg'), 'image/svg+xml', 'public, max-age=86400'),
    }),
    fetch: secured((req: Request) =>
      new URL(req.url).pathname.startsWith('/api/') ? fail(404, 'no such route') : page(req),
    ),
    error: (error) => {
      console.error(error);
      return withHeaders(fail(500, 'internal error'), headers);
    },
  });

  return server;
}
