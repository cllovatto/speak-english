/**
 * Sessions, PINs and the sign-in limit. Unit tier: pure functions and an injected clock;
 * the routes that use them are in tests/integration/api.test.ts.
 */

import { describe, expect, test } from 'bun:test';

import {
  COOKIE,
  clearedCookie,
  createLimiter,
  readCookie,
  roleForPin,
  safeEqual,
  sessionCookie,
  signSession,
  verifySession,
} from '../../src/server/auth.ts';

const SECRET = 'a-test-secret-that-is-thirty-two-chars-long';
const LATER = Date.now() + 60_000;

describe('sessions', () => {
  test('a signed session verifies as its role', () => {
    expect(verifySession(signSession('student', SECRET, LATER), SECRET)).toBe('student');
    expect(verifySession(signSession('teacher', SECRET, LATER), SECRET)).toBe('teacher');
  });

  test('a session promoted to teacher by hand is refused', () => {
    const [, expiry, mac] = signSession('student', SECRET, LATER).split('.');
    expect(verifySession(`teacher.${expiry}.${mac}`, SECRET)).toBeNull();
  });

  test('a session signed with another secret is refused', () => {
    expect(verifySession(signSession('student', 'x'.repeat(40), LATER), SECRET)).toBeNull();
  });

  test('an expired session is refused', () => {
    const token = signSession('student', SECRET, 1_000);
    expect(verifySession(token, SECRET, 999)).toBe('student');
    expect(verifySession(token, SECRET, 1_000)).toBeNull();
  });

  test('garbage is refused', () => {
    for (const bad of [undefined, '', 'student', 'a.b', 'a.b.c.d', 'admin.9999999999999.x']) {
      expect(verifySession(bad, SECRET)).toBeNull();
    }
  });

  test('the cookie is HttpOnly and SameSite=Strict, and Secure only when asked', () => {
    const cookie = sessionCookie('t', 60, false);
    expect(cookie).toStartWith(`${COOKIE}=t;`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Max-Age=60');
    expect(cookie).not.toContain('Secure');
    expect(sessionCookie('t', 60, true)).toContain('Secure');
    expect(clearedCookie(false)).toContain('Max-Age=0');
  });

  test('reading a cookie out of the header', () => {
    expect(readCookie('a=1; se_session=x.y=z; b=2', COOKIE)).toBe('x.y=z');
    expect(readCookie('a=1', COOKIE)).toBeUndefined();
    expect(readCookie(null, COOKIE)).toBeUndefined();
  });
});

describe('PINs', () => {
  const pins = { student: '1234', teacher: '987654' };

  test('each PIN is its role, anything else is nobody', () => {
    expect(roleForPin('1234', pins)).toBe('student');
    expect(roleForPin('987654', pins)).toBe('teacher');
    expect(roleForPin('12345', pins)).toBeNull();
    expect(roleForPin('', pins)).toBeNull();
  });

  test('safeEqual compares whole strings of any length', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
    expect(safeEqual('', '')).toBe(true);
  });
});

describe('the sign-in limit', () => {
  test('blocks an address after the allowed failures, for a minute', () => {
    let now = 0;
    const limiter = createLimiter(3, () => now);
    for (let i = 0; i < 3; i++) {
      expect(limiter.blocked('a')).toBe(false);
      limiter.fail('a');
    }
    expect(limiter.blocked('a')).toBe(true);
    expect(limiter.blocked('b')).toBe(false);
    now = 60_001;
    expect(limiter.blocked('a')).toBe(false);
  });

  test('a success clears the count', () => {
    const limiter = createLimiter(2, () => 0);
    limiter.fail('a');
    limiter.reset('a');
    limiter.fail('a');
    expect(limiter.blocked('a')).toBe(false);
  });
});
