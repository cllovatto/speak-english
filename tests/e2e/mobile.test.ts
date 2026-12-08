/**
 * The page on a phone: nothing spills sideways, everything tappable is a thumb wide, the
 * fields do not make iOS zoom, the progress stays in reach while scrolling.
 *
 * E2E tier: layout, geometry and a mobile viewport exist only in a real browser.
 */

import { describe, expect, test } from 'bun:test';

import { APP, LOGIN, MISSION_HOST, group, inApp, inMission, inRecorder, openMission, signIn, tid } from './harness.ts';
import {
  DESKTOP,
  PHONE,
  SMALL_PHONE,
  click,
  emulate,
  evaluate,
  hasHorizontalOverflow,
  settle,
  type View,
} from './webview.ts';

const g = group();
let view: View;

interface Box {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

const box = (locator: string): Promise<Box> =>
  evaluate<Box>(
    view,
    `(() => { const r = ${locator}.getBoundingClientRect(); return { top: r.top, left: r.left, width: r.width, height: r.height }; })()`,
  );

async function at<T>(size: typeof PHONE, read: () => Promise<T>): Promise<T> {
  await emulate(view, size);
  await settle(view);
  try {
    return await read();
  } finally {
    await emulate(view, PHONE);
    await settle(view);
  }
}

describe('on a phone', () => {
  test('the sign-in fits, and its field is large enough not to zoom', async () => {
    view = await g.view({ size: PHONE });
    expect(await evaluate<number>(view, 'innerWidth')).toBe(PHONE.width);
    expect(await hasHorizontalOverflow(view)).toBe(false);
    const fontSize = await evaluate<string>(view, `getComputedStyle(${LOGIN}.querySelector('${tid('pin')}')).fontSize`);
    expect(Number.parseFloat(fontSize)).toBeGreaterThanOrEqual(16);
    expect(await at(SMALL_PHONE, () => hasHorizontalOverflow(view))).toBe(false);
  });

  test('the challenge fits at 390 and 320 wide, with a mission open', async () => {
    await signIn(view, 'student');
    await openMission(view, 0);
    expect(await hasHorizontalOverflow(view)).toBe(false);
    expect(await at(SMALL_PHONE, () => hasHorizontalOverflow(view))).toBe(false);
  });

  test('the text box reads at 16px or more, so focusing it does not zoom the page', async () => {
    const size = await evaluate<string>(view, `getComputedStyle(${inMission(0, 'draft')}).fontSize`);
    expect(Number.parseFloat(size)).toBeGreaterThanOrEqual(16);
  });

  test('what a thumb taps is at least 44px', async () => {
    for (const locator of [
      inMission(0, 'mission-toggle'),
      inRecorder(0, 'record'),
      inApp('next'),
      inApp('filter'),
      inApp('logout'),
    ]) {
      const b = await box(locator);
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
    }
  });

  test('the progress stays at the top while the missions scroll under it', async () => {
    await view.evaluate(`${MISSION_HOST(20)}.scrollIntoView({ block: 'center', behavior: 'instant' })`);
    await settle(view);
    const bar = await box(inApp('toolbar'));
    expect(bar.top).toBeGreaterThanOrEqual(0);
    /* Just under the top edge, with the few pixels of air the sticky offset leaves. */
    expect(bar.top).toBeLessThan(12);
    expect(bar.height).toBeLessThan(80);
  });

  test('the header and every card span the screen with a margin', async () => {
    const header = await box(`${APP}.querySelector('se-header')`);
    expect(header.left).toBeGreaterThanOrEqual(12);
    expect(header.left + header.width).toBeLessThanOrEqual(PHONE.width - 12);
    const card = await box(MISSION_HOST(0));
    expect(card.width).toBeGreaterThan(PHONE.width - 40);
  });

  /* Padding on a folding row's own child keeps it open by that much, which is how this broke once. */
  test('a folded section takes no more room than its header', async () => {
    if (await evaluate<boolean>(view, `${APP}.querySelector('.howto').hasAttribute('data-open')`)) {
      await click(view, inApp('howto-toggle'));
    }
    const section = await box(`${APP}.querySelector('.howto')`);
    const toggle = await box(inApp('howto-toggle'));
    expect(Math.abs(section.height - toggle.height)).toBeLessThan(2);
  });

  test('every scene keeps its 2:1 frame', async () => {
    const scene = await box(`${MISSION_HOST(0)}.shadowRoot.querySelector('se-scene')`);
    expect(Math.abs(scene.width / scene.height - 2)).toBeLessThan(0.05);
  });
});

describe('on a desktop', () => {
  test('the column stays readable and centred', async () => {
    const main = await at(DESKTOP, () => box(`${APP}.querySelector('main')`));
    expect(main.width).toBeLessThanOrEqual(760);
    expect(Math.abs(main.left - (DESKTOP.width - main.width) / 2)).toBeLessThan(2);
  });
});
