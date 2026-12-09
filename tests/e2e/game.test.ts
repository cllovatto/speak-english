import { describe, expect, test } from 'bun:test';

import { TIMING } from '../../src/client/game/engine.ts';
import { createStore } from '../../src/server/store.ts';
import { t } from '../../src/shared/strings.ts';
import { fakeAudio } from '../support.ts';
import { APP, group, inApp, openMission, recordAndSend, signIn, tid } from './harness.ts';
import {
  DESKTOP,
  PHONE,
  centreOf,
  consoleErrors,
  evaluate,
  hasHorizontalOverflow,
  press,
  tap,
  textOf,
  touch,
  waitUntil,
  type View,
} from './webview.ts';

const g = group();

const GAME = `${APP}.querySelector('se-game')`;
const DIALOG = `${GAME}.shadowRoot.querySelector('${tid('game')}')`;
const inGame = (name: string): string => `${GAME}.shadowRoot.querySelector('${tid(name)}')`;
const phase = (view: View): Promise<string> => evaluate<string>(view, `${DIALOG}.dataset.phase`);

async function sendEverythingButTheLast(): Promise<void> {
  const store = createStore(g.app().db);
  for (let m = 0; m < 39; m++)
    store.saveSubmission(m, { bytes: fakeAudio(m + 1), mime: 'audio/webm', durationMs: 4000 });
}

async function playing(view: View): Promise<void> {
  await waitUntil(view, `!!${DIALOG}?.open && ${GAME}.assets !== null`, { timeout: 8000 });
  await waitUntil(view, `${DIALOG}.dataset.phase === 'wave'`, { timeout: 5000 });
}

const blinking = (view: View, name: string): Promise<boolean> =>
  evaluate<boolean>(
    view,
    `${inGame(name)}.getAnimations().some((a) => a.animationName === 'blink' && a.playState === 'running')`,
  );

async function skipToTheBoss(view: View): Promise<void> {
  await view.evaluate(`(() => { const g = ${GAME}.game; g.wave = 4; g.enemies = []; g.phase = 'wave'; })()`);
}

describe('on a computer', () => {
  let view: View;

  test('sending the last mission throws confetti, then opens the game', async () => {
    await sendEverythingButTheLast();
    view = await g.view({ size: DESKTOP });
    await signIn(view, 'student');
    await openMission(view, 39);
    await recordAndSend(view, 39);
    await waitUntil(view, `!!${APP}.querySelector('se-confetti')`, { timeout: 3000 });
    expect(await evaluate<boolean>(view, `!!${GAME}`)).toBe(false);
    await waitUntil(view, `!!${DIALOG}?.open`, { timeout: 5000 });
    expect(await evaluate<boolean>(view, `!!${APP}.querySelector('se-confetti')`)).toBe(false);
    expect(await textOf(view, inGame('game-banner'))).toContain(t.game.wave(1));
    expect(await textOf(view, inGame('game-notice'))).toBe(t.game.leave);
    await playing(view);
    expect(await evaluate<number>(view, `${GAME}.assets.enemies.length`)).toBe(18);
    expect(await evaluate<string>(view, `${GAME}.sound.state`)).toBe('running');
  });

  test('the notice sits in the bottom-left corner', async () => {
    const box = await evaluate<{ left: number; bottom: number }>(
      view,
      `(() => { const r = ${inGame('game-notice')}.getBoundingClientRect(); return { left: r.left, bottom: innerHeight - r.bottom }; })()`,
    );
    expect(box.left).toBeLessThan(40);
    expect(box.bottom).toBeLessThan(40);
  });

  test('the mouse steers the ship, and a click shoots', async () => {
    const before = await evaluate<number>(view, `${GAME}.game.ship.x`);
    const { width, height } = DESKTOP;
    await view.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: width / 2 - 200, y: height - 100 });
    await waitUntil(view, `${GAME}.game.ship.x < ${before - 60}`);
    await view.cdp('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: width / 2 - 200,
      y: height - 100,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await waitUntil(view, `${GAME}.game.shots.length > 0`, { timeout: 2000 });
    await view.cdp('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: width / 2 - 200,
      y: height - 100,
      button: 'left',
      buttons: 0,
      clickCount: 1,
    });
  });

  test('a right-click opens no menu', async () => {
    await view.evaluate(
      `window.addEventListener('contextmenu', (e) => { window.__menuBlocked = e.defaultPrevented; }, { once: true })`,
    );
    const { width, height } = DESKTOP;
    for (const type of ['mousePressed', 'mouseReleased'] as const) {
      await view.cdp('Input.dispatchMouseEvent', { type, x: width / 2, y: height / 2, button: 'right', clickCount: 1 });
    }
    await waitUntil(view, `window.__menuBlocked !== undefined`, { timeout: 2000 });
    expect(await evaluate<boolean>(view, 'window.__menuBlocked')).toBe(true);
    expect(await evaluate<boolean>(view, `${GAME}.input.fire`)).toBe(false);
  });

  test('flying into the side lights up the invisible wall', async () => {
    const { height } = DESKTOP;
    await view.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: height - 100 });
    await waitUntil(view, `${GAME}.game.wall.left > 0`, { timeout: 2000 });
    await view.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: DESKTOP.width - 2, y: height - 100 });
    await waitUntil(view, `${GAME}.game.wall.right > 0`, { timeout: 2000 });
    await view.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: DESKTOP.width / 2, y: height - 100 });
  });

  test('the speaker mutes the game, and it stays muted the next time', async () => {
    await tap(view, inGame('game-sound'));
    await waitUntil(view, `${inGame('game-sound')}.getAttribute('aria-pressed') === 'true'`);
    expect(await evaluate<boolean>(view, `${GAME}.input.fire`)).toBe(false);
    expect(await evaluate<string>(view, `localStorage.getItem('se-game-muted')`)).toBe('1');
    await press(view, 'Escape');
    await waitUntil(view, `!${GAME}`);
    await tap(view, inApp('play'));
    await waitUntil(view, `!!${DIALOG}?.open`);
    expect(await evaluate<string>(view, `${inGame('game-sound')}.getAttribute('aria-pressed')`)).toBe('true');
    await tap(view, inGame('game-sound'));
    await waitUntil(view, `${inGame('game-sound')}.getAttribute('aria-pressed') === 'false'`);
  });

  test('Esc leaves the game, and the trophy brings it back without confetti', async () => {
    await press(view, 'Escape');
    await waitUntil(view, `!${GAME}`);
    const play = inApp('play');
    expect(await textOf(view, play)).toBe(t.game.play);
    await tap(view, play);
    await waitUntil(view, `!!${DIALOG}?.open`);
    expect(await evaluate<boolean>(view, `!!${APP}.querySelector('se-confetti')`)).toBe(false);
    expect(await phase(view)).toBe('banner');
  });

  test('after the fifth wave, the warning, then Zorrossauro’s laser, and The End', async () => {
    await playing(view);
    await skipToTheBoss(view);
    await waitUntil(view, `!!${inGame('game-warning')}`, { timeout: 2000 });
    expect(await textOf(view, inGame('game-warning'))).toBe(t.game.warning);
    expect(await evaluate<boolean>(view, `!!${inGame('game-warning-rest')}`)).toBe(false);
    expect(await blinking(view, 'game-warning')).toBe(true);
    await waitUntil(view, `!!${inGame('game-warning-rest')}`, { timeout: 3000 });
    expect(await textOf(view, inGame('game-warning-rest'))).toBe(t.game.warningRest);
    expect(await blinking(view, 'game-warning')).toBe(true);
    expect(await blinking(view, 'game-warning-rest')).toBe(true);
    await waitUntil(view, `${DIALOG}.dataset.phase === 'charge'`, { timeout: 10000 });
    expect(await evaluate<number>(view, `${GAME}.game.boss.y`)).toBeCloseTo(0, 0);
    await view.evaluate(`${GAME}.game.phaseT = ${TIMING.charge - 0.5}`);
    await waitUntil(view, `!${GAME}.game.ship.alive`, { timeout: 3000 });
    await waitUntil(view, `${DIALOG}.dataset.phase === 'end'`, { timeout: 6000 });
    expect(await textOf(view, inGame('game-thanks'))).toBe(t.game.thanks);
    expect(await textOf(view, inGame('game-end'))).toBe(t.game.theEnd);
  });

  test('playing again starts from wave 1', async () => {
    await tap(view, inGame('game-restart'));
    await waitUntil(view, `${DIALOG}.dataset.phase === 'banner'`);
    expect(await evaluate<number>(view, `${GAME}.game.wave`)).toBe(0);
    await press(view, 'Escape');
    await waitUntil(view, `!${GAME}`);
    expect(consoleErrors(view)).toEqual([]);
  });
});

describe('on a phone', () => {
  let view: View;

  test('the ship follows the finger and fires by itself', async () => {
    view = await g.view({ size: PHONE });
    await signIn(view, 'student');
    await tap(view, inApp('play'));
    await playing(view);
    await touch(view, 'touchStart', PHONE.width / 2, PHONE.height - 120);
    await touch(view, 'touchMove', PHONE.width - 30, PHONE.height - 120);
    await waitUntil(view, `${GAME}.game.ship.x > 300`);
    await touch(view, 'touchEnd', PHONE.width - 30, PHONE.height - 120);
    await waitUntil(view, `${GAME}.game.shots.length > 0`, { timeout: 2000 });
    expect(await textOf(view, inGame('game-notice'))).toBe(t.game.leaveTouch);
  });

  test('everything fits on the screen', async () => {
    expect(await hasHorizontalOverflow(view)).toBe(false);
    const close = await centreOf(view, inGame('game-close'));
    expect(close.x).toBeGreaterThan(PHONE.width - 60);
    expect(close.y).toBeLessThan(60);
  });

  test('✕ leaves the game', async () => {
    const { x, y } = await centreOf(view, inGame('game-close'));
    await touch(view, 'touchStart', x, y);
    await touch(view, 'touchEnd', x, y);
    await waitUntil(view, `!${GAME}`);
  });

  test('the Back button leaves it too, and stays on the page', async () => {
    await tap(view, inApp('play'));
    await waitUntil(view, `!!${DIALOG}?.open`);
    await view.evaluate('history.back()');
    await waitUntil(view, `!${GAME}`);
    expect(await evaluate<boolean>(view, `!!${inApp('missions')}`)).toBe(true);
    expect(consoleErrors(view)).toEqual([]);
  });
});
