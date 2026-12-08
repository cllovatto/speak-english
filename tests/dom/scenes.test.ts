/**
 * The mission scenes, rendered from props.
 *
 * DOM tier: what is checked is the markup se-scene renders for a mission and the
 * attribute it reflects, which HappyDOM can show without a browser. Whether a scene
 * actually moves when it plays, and stands still otherwise, needs real animation timing
 * and belongs to the e2e tier.
 */

import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/scene.ts';
import { SCENES } from '../../src/client/scenes.ts';
import { MISSION_COUNT } from '../../src/shared/missions.ts';

const mount = async (mission: number) => {
  const el = document.createElement('se-scene');
  el.mission = mission;
  document.body.append(el);
  await el.updateComplete;
  return el;
};

/* Lit's part markers are comments, the same in every template; only the drawing counts. */
const drawing = (el: HTMLElement): string =>
  (el.shadowRoot?.querySelector('svg')?.innerHTML ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');

afterEach(() => {
  document.body.replaceChildren();
});

describe('the mission scenes', () => {
  test('there is one per mission', () => {
    expect(SCENES.length).toBe(MISSION_COUNT);
  });

  test('each renders its own mission in an svg hidden from assistive tech', async () => {
    for (let mission = 0; mission < MISSION_COUNT; mission++) {
      const el = await mount(mission);
      const svg = el.shadowRoot?.querySelector('svg[data-testid="scene"]');
      expect(svg?.getAttribute('data-mission')).toBe(String(mission));
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.querySelectorAll('*').length ?? 0).toBeGreaterThan(8);
    }
  });

  test('no two scenes are the same drawing', async () => {
    const seen = new Map<string, number>();
    for (let mission = 0; mission < MISSION_COUNT; mission++) {
      const markup = drawing(await mount(mission));
      expect(seen.get(markup)).toBeUndefined();
      seen.set(markup, mission);
    }
    expect(seen.size).toBe(MISSION_COUNT);
  });

  test('every scene has something that moves', async () => {
    for (let mission = 0; mission < MISSION_COUNT; mission++) {
      const el = await mount(mission);
      expect(el.shadowRoot?.querySelectorAll('[class*="a-"]').length ?? 0).toBeGreaterThan(0);
    }
  });

  test('playing reflects to the attribute the styles key on, and is off by default', async () => {
    const el = await mount(0);
    expect(el.hasAttribute('playing')).toBe(false);
    el.playing = true;
    await el.updateComplete;
    expect(el.hasAttribute('playing')).toBe(true);
    el.playing = false;
    await el.updateComplete;
    expect(el.hasAttribute('playing')).toBe(false);
  });
});
