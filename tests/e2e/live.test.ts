import { describe, expect, test } from 'bun:test';

import { t } from '../../src/shared/strings.ts';
import { PINS, fakeAudio } from '../support.ts';
import { APP, MISSION_HOST, group, inApp, inMission, signIn } from './harness.ts';
import { click, consoleErrors, evaluate, hasHorizontalOverflow, textOf, waitUntil, type View } from './webview.ts';

const g = group();

async function asOther(pin: string): Promise<string> {
  const res = await fetch(`${g.url()}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

const toastShown = (view: View): Promise<boolean> =>
  evaluate<boolean>(view, `!${inApp('toast')}.hasAttribute('data-hidden')`);

describe('live updates between student and teacher', () => {
  let view: View;

  test('the student sees the teacher’s feedback arrive, and jumps to it', async () => {
    const student = await asOther(PINS.student);
    for (const m of [0, 1]) {
      await fetch(`${g.url()}/api/missions/${m}/audio`, {
        method: 'PUT',
        headers: { cookie: student, 'Content-Type': 'audio/webm', 'X-Duration-Ms': '3000' },
        body: fakeAudio(m + 1),
      });
    }
    view = await g.view();
    await signIn(view, 'student');
    expect(await toastShown(view)).toBe(false);
    const teacher = await asOther(PINS.teacher);
    await fetch(`${g.url()}/api/missions/1/feedback`, {
      method: 'PUT',
      headers: { cookie: teacher, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Lovely pronunciation!' }),
    });
    await waitUntil(view, `!${inApp('toast')}.hasAttribute('data-hidden')`, { timeout: 5000 });
    expect(await textOf(view, inApp('toast-text'))).toBe(t.live.feedback(1));
    await waitUntil(view, `${MISSION_HOST(1)}.status === 'reviewed'`);
    expect(await hasHorizontalOverflow(view)).toBe(false);
    await click(view, inApp('toast-go'));
    await waitUntil(view, `${MISSION_HOST(1)}.open`);
    expect(await evaluate<string>(view, 'location.hash')).toBe('#mission-2');
    expect(await toastShown(view)).toBe(false);
  });

  test('the teacher sees a new recording arrive, and jumps to it', async () => {
    await click(view, inApp('logout'));
    await signIn(view, 'teacher');
    const student = await asOther(PINS.student);
    await fetch(`${g.url()}/api/missions/2/audio`, {
      method: 'PUT',
      headers: { cookie: student, 'Content-Type': 'audio/webm', 'X-Duration-Ms': '3000' },
      body: fakeAudio(3),
    });
    await waitUntil(view, `!${inApp('toast')}.hasAttribute('data-hidden')`, { timeout: 5000 });
    expect(await textOf(view, inApp('toast-text'))).toBe(t.live.submitted(2));
    expect(await evaluate<string>(view, `${MISSION_HOST(2)}.status`)).toBe('sent');
    await click(view, inApp('toast-go'));
    await waitUntil(view, `${MISSION_HOST(2)}.open`);
    expect(await evaluate<boolean>(view, `!!${inMission(2, 'mission-toggle')}`)).toBe(true);
  });

  test('closing the notice hides it', async () => {
    const student = await asOther(PINS.student);
    await fetch(`${g.url()}/api/missions/3/audio`, {
      method: 'PUT',
      headers: { cookie: student, 'Content-Type': 'audio/webm', 'X-Duration-Ms': '3000' },
      body: fakeAudio(4),
    });
    await waitUntil(view, `!${inApp('toast')}.hasAttribute('data-hidden')`, { timeout: 5000 });
    await click(view, inApp('toast-close'));
    expect(await toastShown(view)).toBe(false);
    expect(await evaluate<boolean>(view, `!!${APP}`)).toBe(true);
    expect(consoleErrors(view)).toEqual([]);
  });
});
