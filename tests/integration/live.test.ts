import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { LIVE_PATH, parseLiveEvent, type LiveEvent } from '../../src/shared/wire.ts';
import { PINS, fakeAudio, startApp, type TestApp } from '../support.ts';

let app: TestApp;

beforeAll(() => {
  app = startApp();
});
afterAll(() => app.stop());

async function cookieFor(pin: string): Promise<string> {
  const res = await fetch(`${app.url}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  expect(res.status).toBe(200);
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

interface Listener {
  readonly events: LiveEvent[];
  next(): Promise<LiveEvent>;
  close(): void;
}

async function listen(cookie: string): Promise<Listener> {
  const ws = new WebSocket(`${app.url.replace('http', 'ws')}${LIVE_PATH}`, {
    headers: { cookie, origin: app.url },
  } as unknown as string[]);
  const events: LiveEvent[] = [];
  let read = 0;
  let wake: (() => void) | null = null;
  ws.addEventListener('message', (m) => {
    const event = parseLiveEvent(m.data);
    if (!event) return;
    events.push(event);
    wake?.();
  });
  await new Promise<void>((resolve, reject) => {
    ws.addEventListener('open', () => resolve());
    ws.addEventListener('error', () => reject(new Error('could not connect')));
  });
  const next = async (): Promise<LiveEvent> => {
    if (read >= events.length) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no event')), 2000);
        wake = () => {
          clearTimeout(timer);
          wake = null;
          resolve();
        };
      });
    }
    return events[read++]!;
  };
  return { events, next, close: () => ws.close() };
}

const upgrade = (headers: Record<string, string>): Promise<Response> =>
  fetch(`${app.url}${LIVE_PATH}`, {
    headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', ...headers },
  });

const put = (cookie: string, path: string, body: BodyInit, type: string, extra: Record<string, string> = {}) =>
  fetch(`${app.url}${path}`, { method: 'PUT', headers: { cookie, 'Content-Type': type, ...extra }, body });

const sendAudio = (cookie: string, mission: number) =>
  put(cookie, `/api/missions/${mission}/audio`, fakeAudio(mission + 1), 'audio/webm', { 'X-Duration-Ms': '3000' });

const quiet = () => Bun.sleep(150);

describe('live updates', () => {
  let student: string;
  let teacher: string;

  beforeAll(async () => {
    student = await cookieFor(PINS.student);
    teacher = await cookieFor(PINS.teacher);
  });

  test('only someone signed in can listen', async () => {
    expect((await upgrade({ 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==' })).status).toBe(401);
  });

  test('another site cannot listen with the cookie', async () => {
    const res = await upgrade({
      cookie: student,
      origin: 'https://evil.example',
      'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
    });
    expect(res.status).toBe(403);
  });

  test('the teacher hears about the student’s audio, and the student’s other tabs too', async () => {
    const t = await listen(teacher);
    const s = await listen(student);
    expect((await sendAudio(student, 0)).status).toBe(200);
    const event: LiveEvent = { type: 'submitted', mission: 0, by: 'student' };
    expect(await t.next()).toEqual(event);
    await quiet();
    expect(s.events).toEqual([event]);
    t.close();
    s.close();
  });

  test('the student hears about written feedback and a spoken reply', async () => {
    const s = await listen(student);
    expect(
      (await put(teacher, '/api/missions/0/feedback', JSON.stringify({ text: 'Nice!' }), 'application/json')).status,
    ).toBe(200);
    expect(await s.next()).toEqual({ type: 'feedback', mission: 0, by: 'teacher' });
    const reply = put(teacher, '/api/missions/0/feedback/audio', fakeAudio(9), 'audio/webm', {
      'X-Duration-Ms': '2000',
    });
    expect((await reply).status).toBe(200);
    expect(await s.next()).toEqual({ type: 'feedback', mission: 0, by: 'teacher' });
    s.close();
  });

  test('saving an empty comment, a draft, or marking feedback seen tells nobody', async () => {
    expect((await sendAudio(student, 1)).status).toBe(200);
    const s = await listen(student);
    const t = await listen(teacher);
    await put(teacher, '/api/missions/1/feedback', JSON.stringify({ text: '   ' }), 'application/json');
    await put(student, '/api/missions/2/draft', JSON.stringify({ text: 'Hello' }), 'application/json');
    await fetch(`${app.url}/api/missions/0/feedback/seen`, { method: 'POST', headers: { cookie: student } });
    await quiet();
    expect(s.events).toEqual([]);
    expect(t.events).toEqual([]);
    s.close();
    t.close();
  });

  test('a refused upload tells nobody', async () => {
    const t = await listen(teacher);
    expect((await sendAudio(student, 30)).status).toBe(403);
    await quiet();
    expect(t.events).toEqual([]);
    t.close();
  });
});
