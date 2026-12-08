/**
 * The header and the player. DOM tier: rendering from properties.
 */

import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/header.ts';
import '../../src/client/components/player.ts';
import type { SeHeader } from '../../src/client/components/header.ts';
import type { SePlayer } from '../../src/client/components/player.ts';
import { t } from '../../src/shared/strings.ts';
import { $, $$, mount, settled, text } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the header', () => {
  test('names the challenge and draws its equaliser', async () => {
    const el = mount<SeHeader>('se-header');
    await settled(el);
    expect(text($(el, 'h1'))).toContain(t.headline);
    expect(text($(el, '.kicker'))).toBe(t.kicker);
    expect($$(el, '.eq i').length).toBeGreaterThan(3);
    expect($(el, '.teacher')).toBeNull();
  });

  test('shows the teacher who is looking', async () => {
    const el = mount<SeHeader>('se-header', { viewer: 'teacher' });
    await settled(el);
    expect(text($(el, '.teacher'))).toBe(t.teacherBadge);
  });
});

describe('the player', () => {
  test('shows the length and offers play', async () => {
    const el = mount<SePlayer>('se-player', { durationMs: 65_000 });
    await settled(el);
    expect(text($(el, '[data-testid="duration"]'))).toBe('1:05');
    expect($(el, '[data-testid="play"]')!.getAttribute('aria-label')).toBe(t.player.play);
  });
});
