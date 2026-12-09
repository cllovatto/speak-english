import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { parseConfig, type Config } from '../src/server/config.ts';
import { migrate, openDatabase } from '../src/server/db.ts';
import { createServer } from '../src/server/server.ts';

export const PINS = { student: '1111', teacher: '2222' } as const;

const FILE = {
  server: { port: 3000 },
  database: { dir: 'unused', file: 'unused.sqlite' },
  auth: { session_days: 30, max_attempts_per_minute: 5 },
};

export interface TestApp {
  readonly url: string;
  readonly config: Config;
  readonly db: ReturnType<typeof openDatabase>;
  readonly logs: { event: string; fields: Record<string, unknown> }[];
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
  const logs: TestApp['logs'] = [];
  const server = createServer({
    config,
    db,
    port: 0,
    log: (event, fields = {}) => logs.push({ event, fields }),
    ...(options.distDir ? { distDir: options.distDir } : {}),
  });
  return {
    url: server.url.href.replace(/\/$/, ''),
    config,
    db,
    logs,
    stop: () => {
      void server.stop(true);
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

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

export const fakeAudio = (seed = 1): Uint8Array<ArrayBuffer> =>
  new Uint8Array(Array.from({ length: 256 }, (_, i) => (i * seed) % 256));
