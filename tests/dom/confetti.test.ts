import { afterEach, expect, test } from 'bun:test';

import '../../src/client/components/confetti.ts';
import type { SeConfetti } from '../../src/client/components/confetti.ts';
import { $, fakeSound, mount, settled } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

test('the confetti pops with a sound and says when it is done', async () => {
  const sound = fakeSound();
  const el = mount<SeConfetti>('se-confetti', { sound, duration: 30 });
  const done = new Promise((resolve) => el.addEventListener('confetti-done', resolve));
  await settled(el);
  expect($(el, '[data-testid="confetti"]')).not.toBeNull();
  expect(sound.played).toEqual(['confetti']);
  await done;
});
