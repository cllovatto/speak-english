/**
 * Migrations and the store against a real SQLite file. Integration tier: it needs the
 * database and the file system.
 */

import { afterEach, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { MIGRATIONS_DIR, migrate, openDatabase } from '../../src/server/db.ts';
import { createStore } from '../../src/server/store.ts';
import { MISSION_COUNT } from '../../src/shared/missions.ts';
import { fakeAudio } from '../support.ts';

const dirs: string[] = [];
const tempDir = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'speak-english-db-'));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const fresh = () => {
  const db = openDatabase(join(tempDir(), 'db.sqlite'));
  migrate(db);
  return { db, store: createStore(db) };
};

describe('migrations', () => {
  test('apply once, then skip', () => {
    const db = openDatabase(join(tempDir(), 'nested', 'db.sqlite'));
    expect(migrate(db).applied).toEqual(['0001_schema.sql']);
    expect(migrate(db)).toEqual({ applied: [], skipped: ['0001_schema.sql'] });
    expect(db.query('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });
  });

  test('an applied migration that was edited stops the boot', () => {
    const dir = tempDir();
    cpSync(MIGRATIONS_DIR, join(dir, 'migrations'), { recursive: true });
    const db = openDatabase(join(dir, 'db.sqlite'));
    migrate(db, join(dir, 'migrations'));
    writeFileSync(join(dir, 'migrations', '0001_schema.sql'), '-- edited\n', { flag: 'a' });
    expect(() => migrate(db, join(dir, 'migrations'))).toThrow('was edited');
  });

  test('a failing migration leaves nothing half-applied', () => {
    const dir = tempDir();
    writeFileSync(join(dir, '0001_bad.sql'), 'CREATE TABLE ok (id INTEGER);\nNOT SQL;');
    const db = openDatabase(join(dir, 'db.sqlite'));
    expect(() => migrate(db, dir)).toThrow();
    expect(db.query("SELECT name FROM sqlite_master WHERE name = 'ok'").all()).toEqual([]);
  });
});

describe('the store', () => {
  test('an empty database is 40 untouched missions', () => {
    const { store } = fresh();
    const progress = store.progress();
    expect(progress).toHaveLength(MISSION_COUNT);
    expect(progress[7]).toEqual({ mission: 7, draft: '', submission: null, feedback: null });
  });

  test('drafts are saved and replaced', () => {
    const { store } = fresh();
    store.saveDraft(0, 'first');
    store.saveDraft(0, 'second');
    expect(store.progress()[0]?.draft).toBe('second');
  });

  test('audio round-trips byte for byte, with its type and length', () => {
    const { store } = fresh();
    const bytes = fakeAudio(3);
    store.saveSubmission(0, { bytes, mime: 'audio/webm;codecs=opus', durationMs: 41_000 });
    expect(store.submissionAudio(0)).toEqual({ bytes, mime: 'audio/webm;codecs=opus', durationMs: 41_000 });
    expect(store.progress()[0]?.submission).toMatchObject({ mime: 'audio/webm;codecs=opus', durationMs: 41_000 });
    expect(store.submissionAudio(1)).toBeNull();
  });

  /* The trap the store's header names: a replace that deleted first would cascade. */
  test('replacing the audio keeps the feedback on it', () => {
    const { store } = fresh();
    store.saveSubmission(0, { bytes: fakeAudio(1), mime: 'audio/webm', durationMs: 1000 });
    store.saveFeedbackText(0, 'Nice!');
    store.saveSubmission(0, { bytes: fakeAudio(2), mime: 'audio/webm', durationMs: 2000 });
    expect(store.progress()[0]?.feedback?.text).toBe('Nice!');
  });

  test('feedback needs a submission to hang on', () => {
    const { store } = fresh();
    expect(() => store.saveFeedbackText(5, 'orphan')).toThrow();
  });

  test('feedback audio is stored, read and removed', () => {
    const { store } = fresh();
    store.saveSubmission(0, { bytes: fakeAudio(1), mime: 'audio/webm', durationMs: 1000 });
    store.saveFeedbackAudio(0, { bytes: fakeAudio(4), mime: 'audio/mp4', durationMs: 9000 });
    expect(store.progress()[0]?.feedback).toMatchObject({ text: '', audio: { mime: 'audio/mp4', durationMs: 9000 } });
    expect(store.feedbackAudio(0)?.bytes).toEqual(fakeAudio(4));
    store.clearFeedbackAudio(0);
    expect(store.feedbackAudio(0)).toBeNull();
    expect(store.progress()[0]?.feedback?.audio).toBeNull();
  });

  test('seen is recorded once, and an edit makes the feedback new again', () => {
    const { store } = fresh();
    store.saveSubmission(0, { bytes: fakeAudio(1), mime: 'audio/webm', durationMs: 1000 });
    store.saveFeedbackText(0, 'Nice!');
    store.markFeedbackSeen(0);
    const seen = store.progress()[0]?.feedback?.seenAt;
    expect(seen).toBeString();
    store.markFeedbackSeen(0);
    expect(store.progress()[0]?.feedback?.seenAt).toBe(seen!);
    store.saveFeedbackText(0, 'Nice! One more thing…');
    expect(store.progress()[0]?.feedback?.seenAt).toBeNull();
  });

  test('the data survives closing and reopening the file', () => {
    const path = join(tempDir(), 'db.sqlite');
    const db = openDatabase(path);
    migrate(db);
    createStore(db).saveDraft(2, 'kept');
    db.close();
    const again = openDatabase(path);
    migrate(again);
    expect(createStore(again).progress()[2]?.draft).toBe('kept');
  });
});
