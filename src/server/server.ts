import type { Database } from 'bun:sqlite';
import { resolve } from 'node:path';

import { LIMITS, LIVE_PATH, LIVE_PING, LIVE_PONG, type LiveEvent, type Role } from '../shared/wire.ts';
import { createApi, fail } from './api.ts';
import { COOKIE, createLimiter, readCookie, verifySession } from './auth.ts';
import type { Config } from './config.ts';
import { securityHeaders, withHeaders } from './headers.ts';
import { stdoutLogger, type Logger } from './log.ts';
import { createStore } from './store.ts';

const ROOT = resolve(import.meta.dir, '../..');

const LIVE_TOPIC = 'progress';
const LIVE_IDLE_SECONDS = 60;

interface LiveData {
  readonly role: Role;
  readonly openedAt: number;
}

const sameHost = (req: Request): boolean => {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers.get('host') ?? new URL(req.url).host);
  } catch {
    return false;
  }
};

export interface ServerOptions {
  readonly config: Config;
  readonly db: Database;
  readonly port?: number;
  readonly distDir?: string;
  readonly log?: Logger;
}

export function createServer(options: ServerOptions) {
  const { config, db } = options;
  const dist = options.distDir ?? resolve(ROOT, 'dist');
  const publicDir = resolve(ROOT, 'public');
  const headers = securityHeaders(config.production);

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

  const page = file(resolve(publicDir, 'index.html'), 'text/html; charset=utf-8', 'public, no-cache, no-transform');

  const log = options.log ?? stdoutLogger;
  let server: Bun.Server<LiveData> | undefined;
  const api = createApi({
    config,
    store: createStore(db),
    limiter: createLimiter(config.maxAttemptsPerMinute),
    ip: (req) => server?.requestIP(req)?.address ?? 'unknown',
    notify: (event: LiveEvent) => {
      if (!server) return;
      const delivered = server.subscriberCount(LIVE_TOPIC);
      server.publish(LIVE_TOPIC, JSON.stringify(event));
      log('live.publish', { type: event.type, mission: event.mission, by: event.by, delivered });
    },
  });

  const live = (req: Request, srv: Bun.Server<LiveData>): Response | undefined => {
    const role = verifySession(readCookie(req.headers.get('cookie'), COOKIE), config.sessionSecret);
    if (!role) {
      log('live.refused', { reason: 'not signed in' });
      return withHeaders(fail(401, 'not signed in'), headers);
    }
    if (!sameHost(req)) {
      log('live.refused', { reason: 'wrong origin', role });
      return withHeaders(fail(403, 'wrong origin'), headers);
    }
    if (srv.upgrade(req, { data: { role, openedAt: Date.now() } })) return undefined;
    return withHeaders(fail(426, 'expected a websocket'), headers);
  };

  type Route = (req: never) => Response | Promise<Response>;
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

  const fallback = secured((req: Request) =>
    new URL(req.url).pathname.startsWith('/api/') ? fail(404, 'no such route') : page(req),
  );

  server = Bun.serve<LiveData>({
    port: options.port ?? config.port,
    maxRequestBodySize: LIMITS.maxAudioBytes + 64 * 1024,
    development: !config.production,
    routes: secureRoutes({
      ...api,
      '/': page,
      '/app.js': file(resolve(dist, 'app.js'), 'text/javascript; charset=utf-8', 'no-cache'),
      '/app.js.map': file(resolve(dist, 'app.js.map'), 'application/json', 'no-cache'),
      '/favicon.svg': file(resolve(publicDir, 'favicon.svg'), 'image/svg+xml', 'public, max-age=86400'),
    }),
    fetch: (req, srv) => (new URL(req.url).pathname === LIVE_PATH ? live(req, srv) : fallback(req)),
    websocket: {
      idleTimeout: LIVE_IDLE_SECONDS,
      open: (ws) => {
        ws.subscribe(LIVE_TOPIC);
        log('live.open', { role: ws.data.role, listeners: server?.subscriberCount(LIVE_TOPIC) ?? 0 });
      },
      message: (ws, message) => {
        if (message === LIVE_PING) ws.send(LIVE_PONG);
      },
      close: (ws, code) => {
        log('live.close', {
          role: ws.data.role,
          code,
          seconds: Math.round((Date.now() - ws.data.openedAt) / 1000),
          listeners: server?.subscriberCount(LIVE_TOPIC) ?? 0,
        });
      },
    },
    error: (error) => {
      console.error(error);
      return withHeaders(fail(500, 'internal error'), headers);
    },
  });

  return server;
}
