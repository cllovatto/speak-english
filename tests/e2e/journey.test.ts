/**
 * The brief, end to end, in a real browser against a real server and SQLite file:
 * sign in, write, record with the (fake) microphone, send, unlock the next mission,
 * the teacher reviews with text and audio, the student reads it.
 *
 * E2E tier: the recorder needs a real MediaRecorder and microphone, and the story needs
 * the page, the server and the database together.
 *
 * One browser for both people, who take turns by signing out: views on one Chrome share
 * its cookie jar, so a second window would open already signed in as the first person.
 * Two people signed in at once is covered over HTTP in tests/integration/api.test.ts.
 */

import { describe, expect, test } from 'bun:test';

import { t } from '../../src/shared/strings.ts';
import {
  APP,
  LOGIN,
  MISSION_HOST,
  group,
  inApp,
  inFeedback,
  inMission,
  inRecorder,
  openMission,
  recordAndSend,
  signIn,
  tid,
} from './harness.ts';
import { click, consoleErrors, evaluate, settle, tap, textOf, typeInto, waitUntil, type View } from './webview.ts';

const g = group();
let view: View;

describe('signing in', () => {
  test('the page asks for a PIN, and a wrong one is refused', async () => {
    view = await g.view();
    expect(await evaluate<boolean>(view, `!!${APP}.querySelector('se-login')`)).toBe(true);
    /* A first visit is not a session that ended: the 401 that says "not signed in" must not read as one. */
    expect(await textOf(view, `${LOGIN}.querySelector('${tid('login-notice')}')`)).toBe(t.login.intro);
    await typeInto(view, `${LOGIN}.querySelector('${tid('pin')}')`, '9999');
    await settle(view);
    await click(view, `${LOGIN}.querySelector('${tid('login-submit')}')`);
    await waitUntil(view, `${LOGIN}.querySelector('${tid('login-error')}').textContent.trim() !== ''`);
    expect(await textOf(view, `${LOGIN}.querySelector('${tid('login-error')}')`)).toBe(t.login.wrong);
  });

  test('the student PIN opens the challenge', async () => {
    await signIn(view, 'student');
    expect(await textOf(view, inApp('score'))).toBe(t.progress.score(0, 0));
    expect(await evaluate<string>(view, `${MISSION_HOST(0)}.status`)).toBe('open');
    expect(await evaluate<string>(view, `${MISSION_HOST(1)}.status`)).toBe('locked');
  });
});

describe('the student’s first mission', () => {
  test('a locked mission does not open', async () => {
    expect(await evaluate<boolean>(view, `${inMission(1, 'mission-toggle')}.disabled`)).toBe(true);
  });

  test('the text is saved to the server and is there after a reload', async () => {
    await openMission(view, 0);
    await typeInto(view, inMission(0, 'draft'), 'My favorite video game is chess.');
    await waitUntil(view, `${inMission(0, 'draft-status')}.textContent.includes(${JSON.stringify(t.mission.saved)})`, {
      timeout: 5000,
    });
    await view.navigate(`${g.url()}/`);
    await waitUntil(view, `!!${inApp('missions')}`);
    await settle(view);
    await openMission(view, 0);
    expect(await evaluate<string>(view, `${inMission(0, 'draft')}.value`)).toBe('My favorite video game is chess.');
  });

  test('recording and sending unlocks mission 2', async () => {
    await recordAndSend(view, 0);
    expect(await textOf(view, inRecorder(0, 'recorder-message'))).toBe(t.recorder.sent);
    expect(await evaluate<string>(view, `${MISSION_HOST(0)}.status`)).toBe('sent');
    expect(await evaluate<string>(view, `${MISSION_HOST(1)}.status`)).toBe('open');
    expect(await textOf(view, inApp('score'))).toBe(t.progress.score(1, 3));
  });

  test('the recording reached the server as real audio', async () => {
    const res = await fetch(`${g.url()}/api/missions/0/audio`, {
      headers: { cookie: `se_session=${await sessionCookie(view)}` },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toStartWith('audio/webm');
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(500);
  });

  test('the sent audio plays back', async () => {
    /* A tap, not a click: click() settles, and the progress bar animates for as long as the
       clip plays, so settling would outlast the playback it is meant to observe. */
    const player = `${inRecorder(0, 'sent-audio')}.shadowRoot.querySelector('${tid('play')}')`;
    await tap(view, player);
    await waitUntil(view, `${player}.getAttribute('aria-label') === ${JSON.stringify(t.player.pause)}`, {
      interval: 10,
    });
    await settle(view);
  });

  test('it can be replaced while the teacher has not answered', async () => {
    expect(await evaluate<string>(view, `${inRecorder(0, 'record')}.getAttribute('aria-label')`)).toBe(
      t.recorder.retake,
    );
  });
});

describe('the teacher', () => {
  test('signs in with the other PIN and sees what waits', async () => {
    await click(view, inApp('logout'));
    await signIn(view, 'teacher');
    expect(await textOf(view, inApp('message'))).toBe(t.progress.awaiting(1));
  });

  test('reads the text, listens, and answers in writing and aloud', async () => {
    await click(view, inApp('next'));
    await waitUntil(view, `${MISSION_HOST(0)}.open`);
    await settle(view);
    expect(await textOf(view, inMission(0, 'draft-read'))).toBe('My favorite video game is chess.');
    const play = `${inMission(0, 'student-audio')}.shadowRoot.querySelector('${tid('play')}')`;
    await tap(view, play);
    await waitUntil(view, `${play}.getAttribute('aria-label') === ${JSON.stringify(t.player.pause)}`, { interval: 10 });
    await settle(view);

    await typeInto(view, inFeedback(0, 'feedback-text'), 'Great job! Say “chess” with a longer e.');
    await settle(view);
    await click(view, inFeedback(0, 'feedback-save'));
    await waitUntil(view, `${MISSION_HOST(0)}.status === 'reviewed'`);

    const reply = `${inFeedback(0, 'feedback-recorder')}.shadowRoot`;
    await click(view, `${reply}.querySelector('${tid('record')}')`);
    await Bun.sleep(800);
    await click(view, `${reply}.querySelector('${tid('stop')}')`);
    await waitUntil(view, `!!${reply}.querySelector('${tid('send')}')`);
    await click(view, `${reply}.querySelector('${tid('send')}')`);
    await waitUntil(view, `${MISSION_HOST(0)}.state.feedback.audio !== null`);
    expect(await textOf(view, inApp('message'))).toBe(t.progress.awaiting(0));
  });
});

describe('the student again', () => {
  test('sees the new feedback, and opening it marks it read', async () => {
    await click(view, inApp('logout'));
    await signIn(view, 'student');
    expect(await evaluate<boolean>(view, `!!${inMission(0, 'new-feedback')}`)).toBe(true);
    expect(await textOf(view, inApp('message'))).toContain(t.progress.newFeedback(1));
    await openMission(view, 0);
    await waitUntil(view, `!${inMission(0, 'new-feedback')}`);
    expect(await textOf(view, inFeedback(0, 'feedback-shown'))).toBe('Great job! Say “chess” with a longer e.');
    expect(await evaluate<boolean>(view, `!!${inFeedback(0, 'feedback-audio')}`)).toBe(true);
  });

  test('and the reviewed audio can no longer be replaced', async () => {
    expect(await evaluate<boolean>(view, `!!${inRecorder(0, 'frozen')}`)).toBe(true);
    expect(await evaluate<boolean>(view, `!${inRecorder(0, 'record')}`)).toBe(true);
  });

  test('signing out returns to the PIN screen', async () => {
    await click(view, inApp('logout'));
    await waitUntil(view, `!!${APP}.querySelector('se-login')`);
    const res = await view.evaluate(`fetch('/api/progress').then((r) => r.status)`);
    expect(res).toBe(401);
  });

  test('nothing failed in the browser', () => {
    expect(consoleErrors(view)).toEqual([]);
  });
});

/** The session cookie is HttpOnly, so it is read over CDP rather than from the page. */
async function sessionCookie(view: View): Promise<string> {
  const { cookies } = (await view.cdp('Network.getCookies', {})) as { cookies: { name: string; value: string }[] };
  return cookies.find((c) => c.name === 'se_session')?.value ?? '';
}
