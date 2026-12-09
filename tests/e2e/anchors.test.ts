import { describe, expect, test } from 'bun:test';

import { createStore } from '../../src/server/store.ts';
import { fakeAudio } from '../support.ts';
import { MISSION_HOST, group, inMission, signIn } from './harness.ts';
import { click, consoleErrors, evaluate, settle, waitUntil, type View } from './webview.ts';

const g = group();

const inView = (view: View, i: number): Promise<boolean> =>
  evaluate<boolean>(
    view,
    `(() => { const r = ${MISSION_HOST(i)}.getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight / 2; })()`,
  );

describe('links to a mission', () => {
  let view: View;

  test('a link opened on a fresh page signs in, then opens and shows that mission', async () => {
    const store = createStore(g.app().db);
    for (let m = 0; m < 12; m++)
      store.saveSubmission(m, { bytes: fakeAudio(m + 1), mime: 'audio/webm', durationMs: 3000 });
    view = await g.view();
    await view.evaluate(`location.hash = '#mission-9'`);
    await signIn(view, 'student');
    await waitUntil(view, `${MISSION_HOST(8)}.open`);
    await settle(view);
    expect(await inView(view, 8)).toBe(true);
  });

  test('a reload keeps the mission', async () => {
    await view.evaluate('location.reload()');
    await waitUntil(view, `!!${MISSION_HOST(8)}`, { timeout: 8000 });
    await waitUntil(view, `${MISSION_HOST(8)}.open`);
    await settle(view);
    expect(await inView(view, 8)).toBe(true);
  });

  test('changing the anchor goes to the other mission', async () => {
    await view.evaluate(`location.hash = '#mission-12'`);
    await waitUntil(view, `${MISSION_HOST(11)}.open`);
    await settle(view);
    expect(await inView(view, 11)).toBe(true);
  });

  test('opening a mission by hand puts it in the address, closing takes it out', async () => {
    await click(view, inMission(2, 'mission-toggle'));
    await waitUntil(view, `location.hash === '#mission-3'`);
    await click(view, inMission(2, 'mission-toggle'));
    await waitUntil(view, `location.hash === ''`);
    expect(await evaluate<string>(view, 'location.pathname')).toBe('/');
    expect(consoleErrors(view)).toEqual([]);
  });
});
