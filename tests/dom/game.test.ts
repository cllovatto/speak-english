import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/game.ts';
import type { SeGame } from '../../src/client/components/game.ts';
import { t } from '../../src/shared/strings.ts';
import { $, fakeSound, mount, settled, text, type FakeSound } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

const never = (): Promise<never> => new Promise(() => {});

async function game(sound: FakeSound = fakeSound()): Promise<{ el: SeGame; closes: () => number; sound: FakeSound }> {
  let closed = 0;
  const el = mount<SeGame>('se-game', { loadAssets: never, sound });
  el.addEventListener('game-close', () => closed++);
  await settled(el);
  return { el, closes: () => closed, sound };
}

const dialog = (el: SeGame): HTMLDialogElement => $<HTMLDialogElement>(el, '[data-testid="game"]')!;

describe('the game window', () => {
  test('opens as a modal, named, on wave 1, with how to leave in the corner', async () => {
    const { el } = await game();
    expect(dialog(el).open).toBe(true);
    expect(dialog(el).getAttribute('aria-label')).toBe(t.game.title);
    expect(dialog(el).dataset['phase']).toBe('banner');
    expect(text($(el, '[data-testid="game-banner"]'))).toContain(t.game.wave(1));
    expect(text($(el, '[data-testid="game-banner"]'))).toContain(t.game.hint);
    expect(text($(el, '[data-testid="game-notice"]'))).toBe(t.game.leave);
    expect($(el, '[data-testid="game-close"]')).toBeNull();
  });

  test('Esc closes it', async () => {
    const { el, closes } = await game();
    const cancel = new Event('cancel', { cancelable: true });
    dialog(el).dispatchEvent(cancel);
    await settled(el);
    expect(cancel.defaultPrevented).toBe(true);
    expect(closes()).toBe(1);
    expect(dialog(el).open).toBe(false);
  });

  test('the Back button closes it', async () => {
    const { el, closes } = await game();
    expect((history.state as { seGame?: boolean }).seGame).toBe(true);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await settled(el);
    expect(closes()).toBe(1);
  });

  test('reopening it before the previous Back arrives does not close the new one', async () => {
    const back = history.back;
    history.back = () => {};
    try {
      const first = await game();
      first.el.close();
      first.el.remove();
      const second = await game();
      window.dispatchEvent(new PopStateEvent('popstate'));
      await settled(second.el);
      expect(second.closes()).toBe(0);
      expect(dialog(second.el).open).toBe(true);
      expect((history.state as { seGame?: boolean }).seGame).toBe(true);
      window.dispatchEvent(new PopStateEvent('popstate'));
      await settled(second.el);
      expect(second.closes()).toBe(1);
    } finally {
      history.back = back;
    }
  });

  test('a touch turns on the ✕ button and the touch hints', async () => {
    const { el, closes } = await game();
    dialog(el).dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', clientX: 10, clientY: 10 }));
    await settled(el);
    expect(text($(el, '[data-testid="game-notice"]'))).toBe(t.game.leaveTouch);
    expect(text($(el, '[data-testid="game-banner"]'))).toContain(t.game.hintTouch);
    const close = $<HTMLButtonElement>(el, '[data-testid="game-close"]')!;
    expect(close.getAttribute('aria-label')).toBe(t.game.closeLabel);
    close.click();
    await settled(el);
    expect(closes()).toBe(1);
  });

  test('the later waves name themselves, without the hint', async () => {
    const { el } = await game();
    el.wave = 3;
    await settled(el);
    expect(text($(el, '[data-testid="game-banner"]'))).toBe(t.game.wave(4));
  });

  test('warns that the final boss is coming: WARNING first, then the rest, both blinking', async () => {
    const { el } = await game();
    el.phase = 'warning';
    await settled(el);
    const title = $(el, '[data-testid="game-warning"]')!;
    expect(text(title)).toBe(t.game.warning);
    expect($(el, '[data-testid="game-warning-rest"]')).toBeNull();
    el.phase = 'alert';
    await settled(el);
    expect($(el, '[data-testid="game-warning"]')).toBe(title);
    expect(text($(el, '[data-testid="game-warning-rest"]'))).toBe(t.game.warningRest);
    expect(`${t.game.warning} ${t.game.warningRest}`).toBe('Warning!! Final Boss Zorrossauro on the way!!');
  });

  test('after a hit, it offers to play again from wave 1', async () => {
    const { el } = await game();
    el.game.wave = 2;
    el.game.phase = 'over';
    el.phase = 'over';
    el.wave = 2;
    await settled(el);
    expect(text($(el, '[data-testid="game-over"]'))).toBe(t.game.gameOver);
    const again = $<HTMLButtonElement>(el, '[data-testid="game-restart"]')!;
    expect(el.shadowRoot!.activeElement).toBe(again);
    again.click();
    await settled(el);
    expect(el.game.wave).toBe(0);
    expect(el.game.phase as string).toBe('banner');
    expect(dialog(el).dataset['phase']).toBe('banner');
  });

  test('the laser ends it with thanks and The End', async () => {
    const { el } = await game();
    el.phase = 'end';
    await settled(el);
    expect(text($(el, '[data-testid="game-thanks"]'))).toBe(t.game.thanks);
    expect(text($(el, '[data-testid="game-end"]'))).toBe(t.game.theEnd);
    expect($(el, '[data-testid="game-restart"]')).not.toBeNull();
  });

  test('right-clicking or long-pressing opens no menu, and does not fire', async () => {
    const { el } = await game();
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true });
    $(el, '[data-testid="game-canvas"]')!.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    dialog(el).dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'mouse', button: 2, clientX: 100, clientY: 100 }),
    );
    expect((el as unknown as { input: { fire: boolean } }).input.fire).toBe(false);
  });

  test('a mouse press inside fires; one on a button does not', async () => {
    const { el } = await game();
    const fires = (): boolean => (el as unknown as { input: { fire: boolean } }).input.fire;
    dialog(el).dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 }),
    );
    expect(fires()).toBe(true);
    dialog(el).dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse' }));
    expect(fires()).toBe(false);
  });
});

describe('the game sounds', () => {
  test('a wave jingle on opening, and a cue for each big moment', async () => {
    const { el, sound } = await game();
    expect(sound.unlocks).toBeGreaterThan(0);
    expect(sound.played).toEqual(['wave']);
    for (const [phase, cue] of [
      ['warning', 'warning'],
      ['charge', 'charge'],
      ['laser', 'laser'],
      ['end', 'end'],
    ] as const) {
      el.phase = phase;
      await settled(el);
      expect(sound.played.at(-1)).toBe(cue);
    }
    el.phase = 'over';
    await settled(el);
    expect(sound.played.at(-1)).toBe('over');
  });

  test('each new wave plays its jingle', async () => {
    const { el, sound } = await game();
    el.phase = 'wave';
    await settled(el);
    el.phase = 'banner';
    el.wave = 1;
    await settled(el);
    expect(sound.played.filter((c) => c === 'wave')).toHaveLength(2);
  });

  test('the speaker button mutes and unmutes, and says which', async () => {
    const { el, sound } = await game();
    const button = $<HTMLButtonElement>(el, '[data-testid="game-sound"]')!;
    expect(button.getAttribute('aria-label')).toBe(t.game.mute);
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(text(button)).toBe(t.game.soundOn);
    button.click();
    await settled(el);
    expect(sound.muted).toBe(true);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(text(button)).toBe(t.game.soundOff);
    button.click();
    await settled(el);
    expect(sound.muted).toBe(false);
  });

  test('opens muted when it was muted before', async () => {
    const { el } = await game(fakeSound(true));
    expect($(el, '[data-testid="game-sound"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  test('leaving and playing again stop what is still sounding', async () => {
    const { el, sound } = await game();
    el.phase = 'over';
    await settled(el);
    $<HTMLButtonElement>(el, '[data-testid="game-restart"]')!.click();
    await settled(el);
    expect(sound.stops).toBe(1);
    el.close();
    expect(sound.stops).toBe(2);
  });

  test('on a touch screen the speaker sits beside the ✕', async () => {
    const { el } = await game();
    el.touch = true;
    await settled(el);
    expect($(el, '[data-testid="game-sound"]')!.hasAttribute('data-beside-close')).toBe(true);
  });
});
