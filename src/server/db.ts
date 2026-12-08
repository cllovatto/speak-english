/**
 * The SQLite database and its migrations.
 *
 * Plain SQL files applied in filename order, each in a transaction, tracked in
 * `schema_migrations` with a SHA-256 of the file as applied. Editing an applied migration
 * (a comment included) is refused at boot: the database would no longer match the file
 * that claims to describe it. Add a new migration instead.
 */

import { Database } from 'bun:sqlite';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const MIGRATIONS_DIR = resolve(import.meta.dir, '../../migrations');

export function openDatabase(path: string): Database {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true, strict: true });
  /* WAL lets the page read progress while an upload is being written. */
  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA foreign_keys = ON');
  db.run('PRAGMA busy_timeout = 5000');
  return db;
}

export interface MigrationResult {
  readonly applied: string[];
  readonly skipped: string[];
}

const checksum = (text: string): string => new Bun.CryptoHasher('sha256').update(text).digest('hex');

export function migrate(db: Database, dir = MIGRATIONS_DIR): MigrationResult {
  db.run(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name        TEXT PRIMARY KEY,
    checksum    TEXT NOT NULL,
    applied_at  TEXT NOT NULL
  )`);

  const done = new Map(
    db
      .query<{ name: string; checksum: string }, []>('SELECT name, checksum FROM schema_migrations')
      .all()
      .map((r) => [r.name, r.checksum]),
  );

  const applied: string[] = [];
  const skipped: string[] = [];
  for (const name of readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    const text = readFileSync(join(dir, name), 'utf8');
    const sum = checksum(text);
    const previous = done.get(name);
    if (previous !== undefined) {
      if (previous !== sum)
        throw new Error(`migration ${name} was edited after it was applied; add a new migration instead`);
      skipped.push(name);
      continue;
    }
    db.transaction(() => {
      db.run(text);
      db.run('INSERT INTO schema_migrations (name, checksum, applied_at) VALUES (?, ?, ?)', [
        name,
        sum,
        new Date().toISOString(),
      ]);
    })();
    applied.push(name);
  }
  return { applied, skipped };
}
