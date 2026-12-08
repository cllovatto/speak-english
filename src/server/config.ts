/**
 * The server's configuration: config.toml for everything that is not a secret, the
 * environment for what is (the PINs and the cookie secret) and for what the platform
 * sets (PORT, the database path).
 *
 * Parsed by a pure function over plain inputs, so the unit tier can check every rule
 * without touching the process environment.
 */

import { resolve } from 'node:path';

import fileConfig from '../../config.toml' with { type: 'toml' };

export interface Config {
  readonly port: number;
  readonly dbPath: string;
  readonly production: boolean;
  readonly studentPin: string;
  readonly teacherPin: string;
  readonly sessionSecret: string;
  readonly sessionDays: number;
  readonly maxAttemptsPerMinute: number;
}

/** What config.toml holds; checked rather than trusted, since a typo there would otherwise be `undefined` at runtime. */
interface FileConfig {
  readonly server: { readonly port: number };
  readonly database: { readonly path: string };
  readonly auth: { readonly session_days: number; readonly max_attempts_per_minute: number };
}

type Env = Readonly<Record<string, string | undefined>>;

const ROOT = resolve(import.meta.dir, '../..');

/** Development stand-ins, refused in production so a forgotten variable cannot ship a guessable PIN. */
export const DEV_DEFAULTS = {
  studentPin: '1111',
  teacherPin: '2222',
  sessionSecret: 'development-only-secret-that-is-long-enough!',
} as const;

const PIN = /^\d{4,12}$/;

function positiveInteger(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`config.toml: ${name} must be a positive integer, got ${JSON.stringify(value)}`);
  }
  return value;
}

export function parseConfig(file: unknown, env: Env): Config {
  const f = file as Partial<FileConfig>;
  const production = env['NODE_ENV'] === 'production';

  const secret = (name: string, fallback: string): string => {
    const value = env[name]?.trim();
    if (value) return value;
    if (production) throw new Error(`${name} must be set in production (see config.toml)`);
    return fallback;
  };

  const studentPin = secret('STUDENT_PIN', DEV_DEFAULTS.studentPin);
  const teacherPin = secret('TEACHER_PIN', DEV_DEFAULTS.teacherPin);
  const sessionSecret = secret('SESSION_SECRET', DEV_DEFAULTS.sessionSecret);

  if (!PIN.test(studentPin)) throw new Error('STUDENT_PIN must be 4 to 12 digits');
  if (!PIN.test(teacherPin)) throw new Error('TEACHER_PIN must be 4 to 12 digits');
  /* The PIN is the only thing that tells the two apart. */
  if (studentPin === teacherPin) throw new Error('STUDENT_PIN and TEACHER_PIN must differ');
  if (sessionSecret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');

  const port = env['PORT'] ? Number(env['PORT']) : f.server?.port;
  const path = env['SE_DB_PATH']?.trim() || f.database?.path;
  if (typeof path !== 'string' || path === '') throw new Error('config.toml: database.path must be set');

  return {
    port: positiveInteger(port, 'server.port / PORT'),
    /* Relative to the repo root, not the working directory, so `bun run start` from anywhere finds the same file. */
    dbPath: path === ':memory:' ? path : resolve(ROOT, path),
    production,
    studentPin,
    teacherPin,
    sessionSecret,
    sessionDays: positiveInteger(f.auth?.session_days, 'auth.session_days'),
    maxAttemptsPerMinute: positiveInteger(f.auth?.max_attempts_per_minute, 'auth.max_attempts_per_minute'),
  };
}

export const loadConfig = (env: Env = Bun.env): Config => parseConfig(fileConfig, env);
