/**
 * Who is calling: the student or the teacher, told apart by the PIN they signed in with.
 *
 * The session is a signed cookie, not a row: `<role>.<expiry>.<hmac>`. There are two
 * people and nothing to revoke one by one; rotating SESSION_SECRET signs everyone out.
 */

import { timingSafeEqual } from 'node:crypto';

import { ROLES, type Role } from '../shared/wire.ts';

export const COOKIE = 'se_session';

const hmac = (secret: string, payload: string): string =>
  new Bun.CryptoHasher('sha256', secret).update(payload).digest('base64url');

/** Compares in time independent of where the strings differ, so a PIN cannot be guessed a digit at a time. */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  /* Lengths are compared after a dummy comparison so that a length mismatch costs the same. */
  const same = timingSafeEqual(x.length === y.length ? x : y, y);
  return same && x.length === y.length;
}

export function signSession(role: Role, secret: string, expiresAt: number): string {
  const payload = `${role}.${expiresAt}`;
  return `${payload}.${hmac(secret, payload)}`;
}

export function verifySession(token: string | undefined, secret: string, now = Date.now()): Role | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [role, expiry, mac] = parts as [string, string, string];
  if (!safeEqual(mac, hmac(secret, `${role}.${expiry}`))) return null;
  if (!(ROLES as readonly string[]).includes(role)) return null;
  if (!(Number(expiry) > now)) return null;
  return role as Role;
}

export function roleForPin(pin: string, pins: { readonly student: string; readonly teacher: string }): Role | null {
  /* Both compared every time, so the answer's timing does not say which PIN was close. */
  const student = safeEqual(pin, pins.student);
  const teacher = safeEqual(pin, pins.teacher);
  return student ? 'student' : teacher ? 'teacher' : null;
}

export function sessionCookie(token: string, maxAgeSeconds: number, secure: boolean): string {
  /* Strict, so no other site can make the browser send it: that is the CSRF defence, with
     the JSON-only request bodies api.ts insists on. */
  return [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAgeSeconds}`]
    .concat(secure ? ['Secure'] : [])
    .join('; ');
}

export const clearedCookie = (secure: boolean): string => sessionCookie('', 0, secure);

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return undefined;
}

/**
 * Wrong PINs per address in a sliding minute. A 4-digit PIN has ten thousand values;
 * at five tries a minute that is weeks of guessing, and the student who mistyped twice
 * is not locked out of anything.
 */
export function createLimiter(maxPerMinute: number, clock: () => number = Date.now) {
  const failures = new Map<string, number[]>();
  const recent = (key: string): number[] => {
    const cutoff = clock() - 60_000;
    const list = (failures.get(key) ?? []).filter((t) => t > cutoff);
    if (list.length === 0) failures.delete(key);
    else failures.set(key, list);
    return list;
  };
  return {
    blocked: (key: string): boolean => recent(key).length >= maxPerMinute,
    fail: (key: string): void => {
      failures.set(key, [...recent(key), clock()]);
    },
    reset: (key: string): void => {
      failures.delete(key);
    },
  };
}

export type Limiter = ReturnType<typeof createLimiter>;
