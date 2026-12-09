import { describe, expect, test } from 'bun:test';

import { DEV_DEFAULTS, parseConfig, pinNotice } from '../../src/server/config.ts';

const FILE = {
  server: { port: 3000 },
  database: { dir: 'data', file: 'test.sqlite' },
  auth: { session_days: 30, max_attempts_per_minute: 5 },
};
const PROD = { NODE_ENV: 'production', STUDENT_PIN: '4321', TEACHER_PIN: '8765', SESSION_SECRET: 's'.repeat(40) };

describe('the configuration', () => {
  test('development falls back to the known PINs and secret', () => {
    const c = parseConfig(FILE, {});
    expect(c.production).toBe(false);
    expect(c.studentPin).toBe(DEV_DEFAULTS.studentPin);
    expect(c.teacherPin).toBe(DEV_DEFAULTS.teacherPin);
    expect(c.port).toBe(3000);
    expect(c.dbPath).toEndWith('data/test.sqlite');
  });

  test('production refuses to start without each secret', () => {
    for (const missing of ['STUDENT_PIN', 'TEACHER_PIN', 'SESSION_SECRET']) {
      expect(() => parseConfig(FILE, { ...PROD, [missing]: '' })).toThrow(missing);
    }
    expect(parseConfig(FILE, PROD).production).toBe(true);
  });

  test('PINs are 4 to 12 digits and differ', () => {
    expect(() => parseConfig(FILE, { STUDENT_PIN: '12a4' })).toThrow('STUDENT_PIN');
    expect(() => parseConfig(FILE, { STUDENT_PIN: '123' })).toThrow('STUDENT_PIN');
    expect(() => parseConfig(FILE, { TEACHER_PIN: '1'.repeat(13) })).toThrow('TEACHER_PIN');
    expect(() => parseConfig(FILE, { STUDENT_PIN: '5555', TEACHER_PIN: '5555' })).toThrow('differ');
  });

  test('a short secret is refused', () => {
    expect(() => parseConfig(FILE, { SESSION_SECRET: 'short' })).toThrow('SESSION_SECRET');
  });

  test('the environment overrides the port', () => {
    expect(parseConfig(FILE, { PORT: '8080' }).port).toBe(8080);
  });

  test('CONTAINER_DB_PATH overrides the folder but keeps the file name', () => {
    expect(parseConfig(FILE, { CONTAINER_DB_PATH: '/data' }).dbPath).toBe('/data/test.sqlite');
  });

  test('the database file is a plain name', () => {
    for (const file of ['', 'sub/test.sqlite', '../test.sqlite']) {
      expect(() => parseConfig({ ...FILE, database: { dir: 'data', file } }, {})).toThrow('database.file');
    }
    expect(() => parseConfig({ ...FILE, database: { dir: '', file: 'x.sqlite' } }, {})).toThrow('database.dir');
  });

  test('a malformed file is named in the error', () => {
    expect(() => parseConfig({ ...FILE, auth: { session_days: 0, max_attempts_per_minute: 5 } }, {})).toThrow(
      'auth.session_days',
    );
    expect(() => parseConfig({ ...FILE, server: {} }, {})).toThrow('port');
  });

  test('the startup line shows a PIN only when it is the built-in default', () => {
    expect(pinNotice(parseConfig(FILE, {}))).toBe(
      `development PINs: student ${DEV_DEFAULTS.studentPin}, teacher ${DEV_DEFAULTS.teacherPin}`,
    );
    const fromEnv = pinNotice(parseConfig(FILE, { STUDENT_PIN: '4321', TEACHER_PIN: '8765' }));
    expect(fromEnv).toBe('PINs: student from STUDENT_PIN, teacher from TEACHER_PIN');
    expect(fromEnv).not.toContain('4321');
    expect(fromEnv).not.toContain('8765');
    expect(pinNotice(parseConfig(FILE, { STUDENT_PIN: '4321' }))).toBe(
      `PINs: student from STUDENT_PIN, teacher ${DEV_DEFAULTS.teacherPin}`,
    );
    expect(pinNotice(parseConfig(FILE, PROD))).toBe('PINs: student from STUDENT_PIN, teacher from TEACHER_PIN');
  });

  test('the committed config.toml parses', async () => {
    const { loadConfig } = await import('../../src/server/config.ts');
    expect(loadConfig({}).sessionDays).toBeGreaterThan(0);
  });
});
