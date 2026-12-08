/**
 * A server of the test's own: a fresh SQLite file in a temporary directory, migrated,
 * on a free port. Shared by the integration and e2e tiers, so both boot the app the way
 * src/server/main.ts does and neither can reach the development database.
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { parseConfig, type Config } from '../src/server/config.ts';
import { migrate, openDatabase } from '../src/server/db.ts';
import { createServer } from '../src/server/server.ts';

export const PINS = { student: '1111', teacher: '2222' } as const;

const FILE = {
  server: { port: 3000 },
  database: { path: ':memory:' },
  auth: { session_days: 30, max_attempts_per_minute: 5 },
};

export interface TestApp {
  readonly url: string;
  readonly config: Config;
  readonly db: ReturnType<typeof openDatabase>;
  stop(): void;
}

export function startApp(options: { production?: boolean; distDir?: string } = {}): TestApp {
  const dir = mkdtempSync(join(tmpdir(), 'speak-english-'));
  const env = options.production
    ? { NODE_ENV: 'production', STUDENT_PIN: PINS.student, TEACHER_PIN: PINS.teacher, SESSION_SECRET: 's'.repeat(40) }
    : {};
  const config = { ...parseConfig(FILE, env), dbPath: join(dir, 'test.sqlite') };
  const db = openDatabase(config.dbPath);
  migrate(db);
  const server = createServer({ config, db, port: 0, ...(options.distDir ? { distDir: options.distDir } : {}) });
  return {
    url: server.url.href.replace(/\/$/, ''),
    config,
    db,
    stop: () => {
      void server.stop(true);
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Build the client bundle into a temporary directory, for the tiers that serve the page. */
export async function buildBundle(): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), 'speak-english-dist-'));
  const proc = Bun.spawn(['bun', 'scripts/build.ts', dir], {
    cwd: join(import.meta.dir, '..'),
    stdout: 'ignore',
    stderr: 'pipe',
  });
  if ((await proc.exited) !== 0) throw new Error(`build failed: ${await new Response(proc.stderr).text()}`);
  return dir;
}

/** A few bytes that pass for a recording: the server stores what it is given and checks only the type. */
export const fakeAudio = (seed = 1): Uint8Array<ArrayBuffer> =>
  new Uint8Array(Array.from({ length: 256 }, (_, i) => (i * seed) % 256));
