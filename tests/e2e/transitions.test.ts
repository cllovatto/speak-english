/**
 * The brief: every change to the page is a transition, never a jump. Each test makes
 * one change the way a person would and reads the page within a frame or two, while the
 * change is still moving, to see that something animates and where.
 *
 * E2E tier: whether a CSS transition actually runs is a fact about a real browser's
 * style engine; HappyDOM runs none. The rules on the stylesheets' text are in
 * tests/unit/motion.test.ts.
 */

import { describe, expect, test } from 'bun:test';

import {
  APP,
  MISSION_HOST,
  group,
  inApp,
  inMission,
  inRecorder,
  openMission,
  recordAndSend,
  signIn,
  tid,
} from './harness.ts';
import { RUNNING, click, evaluate, settle, tap, waitUntil, type View } from './webview.ts';

const g = group();
let view: View;

interface Running {
  readonly name: string;
  readonly infinite: boolean;
  readonly target: string;
}

/** The finite animations running right after `act`, read before they finish. */
async function during(act: () => Promise<void>, under = 'document'): Promise<Running[]> {
  await act();
  await Bun.sleep(30);
  const running = await evaluate<Running[]>(view, RUNNING(under));
  await settle(view);
  return running.filter((a) => !a.infinite);
}

const names = (running: readonly Running[]): string[] => [...new Set(running.map((a) => a.name))].sort();

describe('every change animates', () => {
  test('the header arrives, and keeps a gentle loop going', async () => {
    view = await g.view();
    const header = `${APP}.querySelector('se-header').shadowRoot`;
    /* The loops are infinite, so they are running whatever the test's timing. */
    const loops = await evaluate<Running[]>(
      view,
      RUNNING(`document.querySelector('se-app').shadowRoot.querySelector('se-header')`),
    );
    expect(names(loops.filter((a) => a.infinite))).toEqual(expect.arrayContaining(['bob', 'drift', 'eq', 'ring']));
    /* The entrance ran on load: reload and catch it. */
    const entrance = await during(async () => {
      await view.navigate(`${g.url()}/`);
      await waitUntil(view, `!!${header}`);
    });
    expect(names(entrance)).toEqual(expect.arrayContaining(['rise', 'enter']));
  });

  test('signing in swaps the screen with a transition', async () => {
    await waitUntil(view, `!!${APP}.querySelector('se-login')`);
    await settle(view);
    await signIn(view, 'student');
    /* signIn settles, so the swap is read on the way back out instead. */
    const running = await during(() => tap(view, inApp('logout')));
    expect(running.length).toBeGreaterThan(0);
    await signIn(view, 'student');
  });

  test('a mission opens and closes by sliding, and its chevron turns', async () => {
    const opening = await during(() => tap(view, inMission(0, 'mission-toggle')), MISSION_HOST(0));
    expect(names(opening)).toEqual(expect.arrayContaining(['grid-template-rows', 'opacity', 'transform']));
    /* Its scene plays only while open. */
    const scene = await evaluate<Running[]>(view, RUNNING(`${MISSION(0)}.querySelector('se-scene')`));
    expect(scene.some((a) => a.infinite)).toBe(true);
    const closing = await during(() => tap(view, inMission(0, 'mission-toggle')), MISSION_HOST(0));
    expect(names(closing)).toEqual(expect.arrayContaining(['grid-template-rows']));
  });

  test('how it works folds with the same slide', async () => {
    const running = await during(() => tap(view, inApp('howto-toggle')));
    expect(names(running)).toContain('grid-template-rows');
  });

  test('the recorder’s states arrive instead of appearing', async () => {
    await openMission(view, 0);
    /* Each state waits on the browser (the microphone, the encoder), so the read waits for
       the new state to exist and catches its entrance then. */
    const recorder = `${MISSION(0)}.querySelector('se-recorder')`;
    const recording = await during(async () => {
      await tap(view, inRecorder(0, 'record'));
      await waitUntil(view, `!!${inRecorder(0, 'stop')}`, { interval: 10 });
    }, recorder);
    expect(names(recording)).toContain('enter');
    await Bun.sleep(800);
    const recorded = await during(async () => {
      await tap(view, inRecorder(0, 'stop'));
      await waitUntil(view, `!!${inRecorder(0, 'send')}`, { interval: 10 });
    }, recorder);
    expect(names(recorded)).toContain('enter');
  });

  test('sending fills the bar, and the next mission celebrates its unlock', async () => {
    const running = await during(() => tap(view, inRecorder(0, 'send')));
    await waitUntil(view, `${MISSION_HOST(1)}.status === 'open'`);
    /* The unlock is 700ms; the bar 600ms; both still running a frame or two after the answer. */
    const after = await evaluate<Running[]>(view, RUNNING());
    expect(names([...running, ...after])).toEqual(expect.arrayContaining(['unlock']));
    expect(names([...running, ...after]).some((n) => n === 'transform')).toBe(true);
    await settle(view);
  });

  test('the filter folds missions away instead of removing them', async () => {
    const running = await during(() => tap(view, inApp('filter')));
    expect(names(running)).toEqual(expect.arrayContaining(['grid-template-rows', 'opacity']));
    expect(
      await evaluate<boolean>(
        view,
        `${APP}.querySelector('${tid('mission-slot', '[data-mission="0"]')}').hasAttribute('data-closed')`,
      ),
    ).toBe(true);
    await click(view, inApp('filter'));
  });

  test('a status line fades in rather than appearing', async () => {
    await openMission(view, 1);
    const running = await during(
      () =>
        view
          .evaluate(
            `(() => { const a = ${inMission(1, 'draft')}; a.focus(); a.value = 'Hi'; a.dispatchEvent(new Event('input')); a.blur(); })()`,
          )
          .then(() => {}),
      MISSION_HOST(1),
    );
    expect(names(running)).toContain('opacity');
  });

  test('nothing animates once the page is still, apart from the loops', async () => {
    await settle(view);
    const running = await evaluate<Running[]>(view, RUNNING());
    expect(running.filter((a) => !a.infinite)).toEqual([]);
  });
});

describe('reduced motion', () => {
  test('the loops stop and changes still land', async () => {
    const still = await g.view({ reducedMotion: true });
    await signIn(still, 'student');
    const loops = await evaluate<Running[]>(still, RUNNING());
    expect(loops.filter((a) => a.infinite)).toEqual([]);
    await openMission(still, 1);
    expect(await evaluate<boolean>(still, `${MISSION_HOST(1)}.open`)).toBe(true);
    await recordAndSend(still, 1, 600);
    expect(await evaluate<string>(still, `${MISSION_HOST(2)}.status`)).toBe('open');
  });
});

const MISSION = (i: number): string => `${MISSION_HOST(i)}.shadowRoot`;
