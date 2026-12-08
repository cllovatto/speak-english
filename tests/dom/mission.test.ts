/**
 * A mission card from its properties. DOM tier: rendering and events of one component;
 * the card inside the real app, with real transitions, is in tests/e2e.
 */

import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/mission.ts';
import type { SeFeedback } from '../../src/client/components/feedback.ts';
import { DRAFT_DEBOUNCE_MS, type SeMission } from '../../src/client/components/mission.ts';
import type { SeRecorder } from '../../src/client/components/recorder.ts';
import { t } from '../../src/shared/strings.ts';
import { $, $$, fakeApi, feedback, missions, mount, progress, settled, text } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

async function card(props: Partial<SeMission>): Promise<SeMission> {
  const el = mount<SeMission>('se-mission', props);
  await settled(el);
  return el;
}

describe('a locked mission', () => {
  test('shows its title and what unlocks it, and does not open', async () => {
    const el = await card({ mission: 3, status: 'locked', state: missions(0)[3]! });
    expect(text($(el, '.title'))).toBe('My dream gaming setup');
    expect(text($(el, '[data-testid="mission-sub"]'))).toBe(t.mission.locked(3));
    const toggle = $<HTMLButtonElement>(el, '[data-testid="mission-toggle"]')!;
    expect(toggle.disabled).toBe(true);
    expect($(el, 'se-recorder')).toBeNull();
    let toggled = false;
    el.addEventListener('toggle-mission', () => (toggled = true));
    toggle.click();
    expect(toggled).toBe(false);
  });
});

describe('an open mission, for the student', () => {
  test('asks to be opened, closed by default', async () => {
    const el = await card({ mission: 0, status: 'open', state: missions(0)[0]! });
    const toggle = $<HTMLButtonElement>(el, '[data-testid="mission-toggle"]')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect($(el, '#panel')!.hasAttribute('data-closed')).toBe(true);
    let detail: unknown;
    el.addEventListener('toggle-mission', (e) => (detail = (e as CustomEvent).detail));
    toggle.click();
    expect(detail).toEqual({ mission: 0, open: true });
  });

  test('when open, shows the questions, the model, the text box, the recorder and the feedback space', async () => {
    const el = await card({ mission: 0, status: 'open', open: true, state: missions(0)[0]! });
    expect($(el, '#panel')!.hasAttribute('data-closed')).toBe(false);
    expect($$(el, 'li')).toHaveLength(4);
    expect(text($(el, '.model'))).toContain('Minecraft');
    expect($(el, '[data-testid="draft"]')).not.toBeNull();
    expect($(el, 'se-recorder')).not.toBeNull();
    expect($(el, 'se-feedback')).not.toBeNull();
    expect($(el, 'se-scene')!.hasAttribute('playing')).toBe(true);
  });

  test('a mission without a model paragraph has none', async () => {
    const el = await card({ mission: 3, status: 'open', open: true, state: missions(3)[3]! });
    expect($(el, '.model')).toBeNull();
  });

  test('the text is saved after a pause in typing, and the app is told', async () => {
    const api = fakeApi(progress('student'));
    const el = await card({ mission: 0, status: 'open', open: true, state: missions(0)[0]!, api });
    let reported = false;
    el.addEventListener('progress', () => (reported = true));
    const area = $<HTMLTextAreaElement>(el, '[data-testid="draft"]')!;
    area.value = 'My favorite game is chess.';
    area.dispatchEvent(new Event('input'));
    expect(api.calls).toHaveLength(0);
    await new Promise((r) => setTimeout(r, DRAFT_DEBOUNCE_MS + 50));
    await settled(el);
    expect(api.calls).toEqual([{ method: 'saveDraft', args: [0, 'My favorite game is chess.'] }]);
    expect(reported).toBe(true);
    expect(text($(el, '[data-testid="draft-status"]'))).toBe(t.mission.saved);
  });

  test('leaving the box saves at once', async () => {
    const api = fakeApi(progress('student'));
    const el = await card({ mission: 0, status: 'open', open: true, state: missions(0)[0]!, api });
    const area = $<HTMLTextAreaElement>(el, '[data-testid="draft"]')!;
    area.value = 'Quick';
    area.dispatchEvent(new Event('input'));
    area.dispatchEvent(new Event('blur'));
    await settled(el);
    expect(api.calls.map((c) => c.method)).toEqual(['saveDraft']);
  });

  test('a failed save says so', async () => {
    const api = fakeApi(progress('student'));
    api.failWith = 500;
    const el = await card({ mission: 0, status: 'open', open: true, state: missions(0)[0]!, api });
    const area = $<HTMLTextAreaElement>(el, '[data-testid="draft"]')!;
    area.value = 'x';
    area.dispatchEvent(new Event('input'));
    await el.flush();
    await settled(el);
    expect(text($(el, '[data-testid="draft-status"]'))).toBe(t.mission.saveFailed);
  });

  test('the saved text arrives from the server', async () => {
    const state = { ...missions(0)[0]!, draft: 'From the database' };
    const el = await card({ mission: 0, status: 'open', open: true, state });
    expect($<HTMLTextAreaElement>(el, '[data-testid="draft"]')!.value).toBe('From the database');
  });

  test('the next mission to do is marked', async () => {
    const el = await card({ mission: 0, status: 'open', current: true, state: missions(0)[0]! });
    expect($(el, '.card')!.hasAttribute('data-current')).toBe(true);
  });
});

describe('statuses', () => {
  test('sent and reviewed read as such', async () => {
    const sent = await card({ mission: 0, status: 'sent', state: missions(1)[0]! });
    expect(text($(sent, '[data-testid="mission-sub"]'))).toBe(t.mission.sent);
    const reviewed = await card({
      mission: 0,
      status: 'reviewed',
      state: { ...missions(1)[0]!, feedback: feedback() },
    });
    expect(text($(reviewed, '[data-testid="mission-sub"]'))).toBe(t.mission.reviewed);
  });

  test('new feedback carries a badge until it is seen', async () => {
    const unseen = await card({ mission: 0, status: 'reviewed', state: { ...missions(1)[0]!, feedback: feedback() } });
    expect(text($(unseen, '[data-testid="new-feedback"]'))).toBe(t.mission.newBadge);
    const seen = await card({
      mission: 0,
      status: 'reviewed',
      state: { ...missions(1)[0]!, feedback: feedback({ seenAt: '2026-12-02T00:00:00.000Z' }) },
    });
    expect($(seen, '[data-testid="new-feedback"]')).toBeNull();
  });

  test('a reviewed mission freezes the recorder', async () => {
    const el = await card({
      mission: 0,
      status: 'reviewed',
      open: true,
      state: { ...missions(1)[0]!, feedback: feedback() },
    });
    expect($<SeRecorder>(el, 'se-recorder')!.frozen).toBe(true);
  });

  test('a mission that unlocks plays its unlock, once', async () => {
    const el = await card({ mission: 1, status: 'locked', state: missions(0)[1]! });
    expect($(el, '.card')!.hasAttribute('data-unlocked')).toBe(false);
    el.status = 'open';
    await settled(el);
    expect($(el, '.card')!.hasAttribute('data-unlocked')).toBe(true);
  });
});

describe('for the teacher', () => {
  test('the text is read-only, the audio is a player, and the feedback is editable', async () => {
    const state = { ...missions(1)[0]!, draft: 'My favorite video game is Minecraft.' };
    const el = await card({ mission: 0, status: 'sent', viewer: 'teacher', open: true, state });
    expect($(el, '[data-testid="draft"]')).toBeNull();
    expect(text($(el, '[data-testid="draft-read"]'))).toBe('My favorite video game is Minecraft.');
    expect($(el, 'se-recorder[data-testid="recorder"]')).toBeNull();
    expect($(el, '[data-testid="student-audio"]')).not.toBeNull();
    expect($<SeFeedback>(el, 'se-feedback')!.viewer).toBe('teacher');
  });

  test('no badge for the teacher', async () => {
    const el = await card({
      mission: 0,
      status: 'reviewed',
      viewer: 'teacher',
      state: { ...missions(1)[0]!, feedback: feedback() },
    });
    expect($(el, '[data-testid="new-feedback"]')).toBeNull();
  });
});
