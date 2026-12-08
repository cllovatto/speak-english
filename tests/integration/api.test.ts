import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { rmSync } from 'node:fs';

import { MISSION_COUNT } from '../../src/shared/missions.ts';
import { LIMITS, type Progress } from '../../src/shared/wire.ts';
import { PINS, buildBundle, fakeAudio, startApp, type TestApp } from '../support.ts';

let app: TestApp;
let dist: string;

beforeAll(async () => {
  dist = await buildBundle();
  app = startApp({ distDir: dist });
});
afterAll(() => {
  app.stop();
  rmSync(dist, { recursive: true, force: true });
});

class Client {
  cookie = '';

  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.cookie) headers.set('cookie', this.cookie);
    const res = await fetch(`${app.url}${path}`, { ...init, headers });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0] ?? '';
    return res;
  }

  json(method: string, path: string, body: unknown): Promise<Response> {
    return this.fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }

  audio(path: string, bytes = fakeAudio(), type = 'audio/webm;codecs=opus', durationMs = '42000'): Promise<Response> {
    return this.fetch(path, {
      method: 'PUT',
      headers: { 'Content-Type': type, 'X-Duration-Ms': durationMs },
      body: bytes,
    });
  }

  async signIn(pin: string): Promise<this> {
    const res = await this.json('POST', '/api/session', { pin });
    expect(res.status).toBe(200);
    return this;
  }
}

const progressOf = async (res: Response): Promise<Progress> => {
  expect(res.status).toBe(200);
  return (await res.json()) as Progress;
};

describe('the page', () => {
  test('/ serves the page with the security headers', async () => {
    const res = await fetch(`${app.url}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('content-security-policy')).toContain("script-src 'self'");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('permissions-policy')).toContain('microphone=(self)');
    const html = await res.text();
    expect(html).toContain('<se-app>');
    expect(html).toContain('/app.js');
  });

  test('the page forbids proxies from rewriting it, so Cloudflare injects no analytics script', async () => {
    for (const path of ['/', '/whatever']) {
      for (const encoding of ['identity', 'gzip']) {
        const res = await fetch(`${app.url}${path}`, { headers: { 'Accept-Encoding': encoding }, decompress: false });
        const directives = (res.headers.get('cache-control') ?? '').split(',').map((d) => d.trim());
        expect(directives).toEqual(expect.arrayContaining(['public', 'no-cache', 'no-transform']));
      }
    }
  });

  test('the bundle and the icon are served', async () => {
    const js = await fetch(`${app.url}/app.js`);
    expect(js.status).toBe(200);
    expect(js.headers.get('content-type')).toContain('javascript');
    expect((await js.text()).length).toBeGreaterThan(10_000);
    expect((await fetch(`${app.url}/favicon.svg`)).headers.get('content-type')).toBe('image/svg+xml');
  });

  test('the bundle is gzipped for a client that takes it', async () => {
    const plain = await fetch(`${app.url}/app.js`, { headers: { 'Accept-Encoding': 'identity' }, decompress: false });
    expect(plain.headers.get('content-encoding')).toBeNull();
    const size = (await plain.arrayBuffer()).byteLength;
    const gz = await fetch(`${app.url}/app.js`, { headers: { 'Accept-Encoding': 'gzip, br' }, decompress: false });
    expect(gz.headers.get('content-encoding')).toBe('gzip');
    expect(gz.headers.get('vary')).toBe('Accept-Encoding');
    const bytes = new Uint8Array(await gz.arrayBuffer());
    expect(bytes.byteLength).toBeLessThan(size / 2);
    expect(Bun.gunzipSync(bytes).byteLength).toBe(size);
  });

  test('any other path is the page, any other API path a JSON 404', async () => {
    expect((await fetch(`${app.url}/whatever`)).headers.get('content-type')).toContain('text/html');
    const res = await fetch(`${app.url}/api/nope`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'no such route' });
    expect(res.headers.get('content-security-policy')).toBeString();
  });

  test('health', async () => {
    expect(await (await fetch(`${app.url}/api/health`)).json()).toEqual({ ok: true });
  });
});

describe('signing in', () => {
  test('nothing is readable before it', async () => {
    const c = new Client();
    expect((await c.fetch('/api/session')).status).toBe(401);
    expect((await c.fetch('/api/progress')).status).toBe(401);
    expect((await c.fetch('/api/missions/0/audio')).status).toBe(401);
  });

  test('each PIN signs in as its role, with an HttpOnly, SameSite=Strict cookie', async () => {
    for (const [role, pin] of Object.entries(PINS)) {
      const c = new Client();
      const res = await c.json('POST', '/api/session', { pin });
      expect(await res.json()).toEqual({ role });
      const cookie = res.headers.get('set-cookie') ?? '';
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).not.toContain('Secure');
      expect(await (await c.fetch('/api/session')).json()).toEqual({ role });
    }
  });

  test('a wrong PIN is refused', async () => {
    const res = await new Client().json('POST', '/api/session', { pin: '0000' });
    expect(res.status).toBe(401);
  });

  test('a PIN sent as a form is refused, so another site cannot post one', async () => {
    const res = await new Client().fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `pin=${PINS.student}`,
    });
    expect(res.status).toBe(401);
  });

  test('a forged cookie is nobody', async () => {
    const c = new Client();
    c.cookie = `se_session=teacher.${Date.now() + 1e9}.forged`;
    expect((await c.fetch('/api/progress')).status).toBe(401);
  });

  test('signing out clears the cookie', async () => {
    const c = await new Client().signIn(PINS.student);
    const res = await c.fetch('/api/session', { method: 'DELETE' });
    expect(res.status).toBe(204);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
    expect((await c.fetch('/api/progress')).status).toBe(401);
  });
});

describe('the student', () => {
  test('starts with 40 missions and nothing sent', async () => {
    const c = await new Client().signIn(PINS.student);
    const p = await progressOf(await c.fetch('/api/progress'));
    expect(p.role).toBe('student');
    expect(p.missions).toHaveLength(MISSION_COUNT);
    expect(p.missions.every((m) => m.submission === null)).toBe(true);
  });

  test('saves the text of an open mission, not of a locked one', async () => {
    const c = await new Client().signIn(PINS.student);
    const p = await progressOf(await c.json('PUT', '/api/missions/0/draft', { text: 'My favorite video game is…' }));
    expect(p.missions[0]?.draft).toBe('My favorite video game is…');
    expect((await c.json('PUT', '/api/missions/1/draft', { text: 'too early' })).status).toBe(403);
  });

  test('bad drafts are refused', async () => {
    const c = await new Client().signIn(PINS.student);
    expect((await c.json('PUT', '/api/missions/0/draft', { text: 5 })).status).toBe(400);
    expect((await c.json('PUT', '/api/missions/0/draft', { text: 'x'.repeat(LIMITS.maxDraftChars + 1) })).status).toBe(
      413,
    );
    expect((await c.json('PUT', '/api/missions/40/draft', { text: 'x' })).status).toBe(404);
    expect((await c.json('PUT', '/api/missions/abc/draft', { text: 'x' })).status).toBe(404);
  });

  test('bad audio is refused', async () => {
    const c = await new Client().signIn(PINS.student);
    expect((await c.audio('/api/missions/0/audio', fakeAudio(), 'text/plain')).status).toBe(415);
    expect((await c.audio('/api/missions/0/audio', new Uint8Array(0))).status).toBe(400);
    expect((await c.audio('/api/missions/0/audio', fakeAudio(), 'audio/webm', 'soon')).status).toBe(400);
    expect((await c.audio('/api/missions/0/audio', fakeAudio(), 'audio/webm', '999999999')).status).toBe(400);
    const big = new Uint8Array(LIMITS.maxAudioBytes + 1);
    expect([413]).toContain((await c.audio('/api/missions/0/audio', big)).status);
  });

  test('cannot send audio to a locked mission', async () => {
    const c = await new Client().signIn(PINS.student);
    expect((await c.audio('/api/missions/3/audio')).status).toBe(403);
  });

  test('cannot write feedback', async () => {
    const c = await new Client().signIn(PINS.student);
    expect((await c.json('PUT', '/api/missions/0/feedback', { text: 'I am great' })).status).toBe(403);
  });
});

describe('a mission from recording to feedback', () => {
  let student: Client;
  let teacher: Client;

  beforeAll(async () => {
    student = await new Client().signIn(PINS.student);
    teacher = await new Client().signIn(PINS.teacher);
  });

  test('feedback cannot come before the audio', async () => {
    expect((await teacher.json('PUT', '/api/missions/0/feedback', { text: 'early' })).status).toBe(409);
    expect((await teacher.audio('/api/missions/0/feedback/audio')).status).toBe(409);
  });

  test('sending audio unlocks the next mission', async () => {
    const p = await progressOf(await student.audio('/api/missions/0/audio', fakeAudio(7)));
    expect(p.missions[0]?.submission).toMatchObject({ mime: 'audio/webm;codecs=opus', durationMs: 42_000 });
    expect((await student.json('PUT', '/api/missions/1/draft', { text: 'now open' })).status).toBe(200);
  });

  test('both can play it back, byte for byte', async () => {
    for (const c of [student, teacher]) {
      const res = await c.fetch('/api/missions/0/audio');
      expect(res.headers.get('content-type')).toBe('audio/webm;codecs=opus');
      expect(res.headers.get('cache-control')).toContain('no-store');
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(fakeAudio(7));
    }
    expect((await student.fetch('/api/missions/5/audio')).status).toBe(404);
  });

  test('the student may replace it while there is no feedback', async () => {
    await progressOf(await student.audio('/api/missions/0/audio', fakeAudio(9), 'audio/mp4', '30000'));
    const res = await teacher.fetch('/api/missions/0/audio');
    expect(res.headers.get('content-type')).toBe('audio/mp4');
  });

  test('an empty comment does not freeze it', async () => {
    await progressOf(await teacher.json('PUT', '/api/missions/0/feedback', { text: '  ' }));
    expect((await student.audio('/api/missions/0/audio', fakeAudio(9))).status).toBe(200);
  });

  test('the teacher writes feedback, and then the audio is final', async () => {
    const p = await progressOf(await teacher.json('PUT', '/api/missions/0/feedback', { text: 'Great job, André!' }));
    expect(p.role).toBe('teacher');
    expect(p.missions[0]?.feedback).toMatchObject({ text: 'Great job, André!', audio: null, seenAt: null });
    expect((await student.audio('/api/missions/0/audio')).status).toBe(409);
  });

  test('the teacher cannot write drafts or send the student audio', async () => {
    expect((await teacher.json('PUT', '/api/missions/1/draft', { text: 'x' })).status).toBe(403);
    expect((await teacher.audio('/api/missions/1/audio')).status).toBe(403);
  });

  test('the teacher adds a spoken reply, and can remove it', async () => {
    let p = await progressOf(await teacher.audio('/api/missions/0/feedback/audio', fakeAudio(11), 'audio/ogg', '8000'));
    expect(p.missions[0]?.feedback?.audio).toEqual({ mime: 'audio/ogg', durationMs: 8000 });
    const res = await student.fetch('/api/missions/0/feedback/audio');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(fakeAudio(11));
    p = await progressOf(await teacher.fetch('/api/missions/0/feedback/audio', { method: 'DELETE' }));
    expect(p.missions[0]?.feedback?.audio).toBeNull();
    expect(p.missions[0]?.feedback?.text).toBe('Great job, André!');
    expect((await student.fetch('/api/missions/0/feedback/audio')).status).toBe(404);
  });

  test('the student marks it seen; only the student can', async () => {
    expect((await teacher.fetch('/api/missions/0/feedback/seen', { method: 'POST' })).status).toBe(403);
    const p = await progressOf(await student.fetch('/api/missions/0/feedback/seen', { method: 'POST' }));
    expect(p.missions[0]?.feedback?.seenAt).toBeString();
  });

  test('an edit by the teacher makes it new again', async () => {
    const p = await progressOf(
      await teacher.json('PUT', '/api/missions/0/feedback', { text: 'Great job! Watch the -ed.' }),
    );
    expect(p.missions[0]?.feedback?.seenAt).toBeNull();
  });

  test('progress is the same for both, apart from the role', async () => {
    const a = await progressOf(await student.fetch('/api/progress'));
    const b = await progressOf(await teacher.fetch('/api/progress'));
    expect(a.missions).toEqual(b.missions);
    expect([a.role, b.role]).toEqual(['student', 'teacher']);
  });
});

describe('the sign-in limit', () => {
  test('five wrong PINs a minute, then even the right one waits', async () => {
    const c = new Client();
    for (let i = 0; i < app.config.maxAttemptsPerMinute; i++) {
      expect((await c.json('POST', '/api/session', { pin: '9999' })).status).toBe(401);
    }
    expect((await c.json('POST', '/api/session', { pin: '9999' })).status).toBe(429);
    expect((await c.json('POST', '/api/session', { pin: PINS.student })).status).toBe(429);
  });
});

describe('in production', () => {
  test('the cookie is Secure and HSTS is sent', async () => {
    const prod = startApp({ production: true, distDir: dist });
    try {
      const res = await fetch(`${prod.url}/api/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: PINS.student }),
      });
      expect(res.headers.get('set-cookie')).toContain('Secure');
      expect(res.headers.get('strict-transport-security')).toContain('max-age');
    } finally {
      prod.stop();
    }
  });
});
