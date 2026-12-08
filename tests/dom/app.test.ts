/**
 * The whole page from a fake API: which screen shows, the weeks, the filter, the
 * buttons. DOM tier: state to markup, without a server; with the real one and real
 * layout, the same flows are in tests/e2e.
 */

import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/app.ts';
import { isPending, type SeApp } from '../../src/client/components/app.ts';
import type { SeMission } from '../../src/client/components/mission.ts';
import { t } from '../../src/shared/strings.ts';
import { $, $$, fakeApi, feedback, mount, progress, settled, text, type FakeApi } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

async function app(api: FakeApi): Promise<SeApp> {
  const el = mount<SeApp>('se-app', { api });
  await settled(el);
  return el;
}

const missionEl = (el: SeApp, i: number): SeMission => $<SeMission>(el, `se-mission[data-mission="${i}"]`)!;
const slotClosed = (el: SeApp, i: number): boolean =>
  $(el, `[data-testid="mission-slot"][data-mission="${i}"]`)!.hasAttribute('data-closed');

describe('the screens', () => {
  test('signed out, it asks for the PIN', async () => {
    const api = fakeApi();
    api.failWith = 401;
    const el = await app(api);
    expect(el.phase).toBe('login');
    expect($(el, 'se-login')).not.toBeNull();
  });

  test('a server that cannot be reached offers to try again', async () => {
    const api = fakeApi();
    api.failWith = 503;
    const el = await app(api);
    expect($(el, '[data-testid="load-error"]')).not.toBeNull();
    api.failWith = null;
    $<HTMLButtonElement>(el, '[data-testid="load-error"] button')!.click();
    await settled(el);
    expect(el.phase).toBe('ready');
  });

  test('signed in, 8 weeks of 5 missions', async () => {
    const el = await app(fakeApi(progress('student')));
    expect(el.phase).toBe('ready');
    expect($$(el, '[data-testid="week"]')).toHaveLength(8);
    expect($$(el, 'se-mission')).toHaveLength(40);
    expect(text($(el, '[data-testid="week"]'))).toBe(t.week(0, 0, 5));
  });

  test('signing out returns to the PIN', async () => {
    const api = fakeApi(progress('student'));
    const el = await app(api);
    $<HTMLButtonElement>(el, '[data-testid="logout"]')!.click();
    await settled(el);
    expect(api.calls.map((c) => c.method)).toContain('logout');
    expect(el.phase).toBe('login');
  });
});

describe('the student', () => {
  test('sees the unlock rule: what is sent, what is next, what is locked', async () => {
    const el = await app(fakeApi(progress('student', 2)));
    expect(missionEl(el, 0).status).toBe('sent');
    expect(missionEl(el, 1).status).toBe('sent');
    expect(missionEl(el, 2).status).toBe('open');
    expect(missionEl(el, 2).current).toBe(true);
    expect(missionEl(el, 3).status).toBe('locked');
    expect(text($(el, '[data-testid="score"]'))).toBe(t.progress.score(2, 5));
    expect(text($(el, '[data-testid="message"]'))).toBe(t.progress.keepGoing(38));
  });

  test('how it works is open on the first visit only', async () => {
    const first = await app(fakeApi(progress('student', 0)));
    expect($(first, '#howto')!.hasAttribute('data-closed')).toBe(false);
    first.remove();
    const later = await app(fakeApi(progress('student', 3)));
    expect($(later, '#howto')!.hasAttribute('data-closed')).toBe(true);
  });

  test('“next” opens the mission to do', async () => {
    const el = await app(fakeApi(progress('student', 4)));
    expect(missionEl(el, 4).open).toBe(false);
    $<HTMLButtonElement>(el, '[data-testid="next"]')!.click();
    await settled(el);
    expect(missionEl(el, 4).open).toBe(true);
  });

  test('the filter folds away what was sent, and its week when all of it was', async () => {
    const el = await app(fakeApi(progress('student', 6)));
    $<HTMLButtonElement>(el, '[data-testid="filter"]')!.click();
    await settled(el);
    expect(slotClosed(el, 0)).toBe(true);
    expect(slotClosed(el, 6)).toBe(false);
    expect(slotClosed(el, 10)).toBe(false);
    expect($(el, '[data-testid="week-slot"][data-week="0"]')!.hasAttribute('data-closed')).toBe(true);
    expect($(el, '[data-testid="week-slot"][data-week="1"]')!.hasAttribute('data-closed')).toBe(false);
    expect(text($(el, '[data-testid="filter"]'))).toBe(t.filterAll);
  });

  test('new feedback is announced, and opening it marks it seen', async () => {
    const api = fakeApi(progress('student', 2, { 0: { feedback: feedback() } }));
    const el = await app(api);
    expect(text($(el, '[data-testid="message"]'))).toContain(t.progress.newFeedback(1));
    missionEl(el, 0).dispatchEvent(
      new CustomEvent('toggle-mission', { detail: { mission: 0, open: true }, bubbles: true, composed: true }),
    );
    await settled(el);
    expect(api.calls.map((c) => c.method)).toContain('markSeen');
  });

  test('a progress event from a card replaces the state', async () => {
    const el = await app(fakeApi(progress('student', 0)));
    missionEl(el, 0).dispatchEvent(
      new CustomEvent('progress', { detail: progress('student', 1), bubbles: true, composed: true }),
    );
    await settled(el);
    expect(missionEl(el, 1).status).toBe('open');
  });

  test('all done', async () => {
    const el = await app(fakeApi(progress('student', 40)));
    expect(text($(el, '[data-testid="message"]'))).toBe(t.progress.allDone);
    expect($<HTMLButtonElement>(el, '[data-testid="next"]')!.disabled).toBe(true);
  });
});

describe('the teacher', () => {
  test('sees what waits for feedback, and “next” goes there', async () => {
    const el = await app(fakeApi(progress('teacher', 3, { 0: { feedback: feedback() } })));
    expect(text($(el, '[data-testid="message"]'))).toBe(t.progress.awaiting(2));
    expect(text($(el, '[data-testid="next"]'))).toBe(t.nextTeacher);
    $<HTMLButtonElement>(el, '[data-testid="next"]')!.click();
    await settled(el);
    expect(missionEl(el, 1).open).toBe(true);
    expect(missionEl(el, 1).viewer).toBe('teacher');
  });

  test('the filter keeps only what waits for feedback', async () => {
    const el = await app(fakeApi(progress('teacher', 3, { 0: { feedback: feedback() } })));
    $<HTMLButtonElement>(el, '[data-testid="filter"]')!.click();
    await settled(el);
    expect([0, 1, 2, 3].map((i) => slotClosed(el, i))).toEqual([true, false, false, true]);
  });

  test('what counts as pending, for each', () => {
    expect(isPending('open', 'student')).toBe(true);
    expect(isPending('locked', 'student')).toBe(true);
    expect(isPending('sent', 'student')).toBe(false);
    expect(isPending('sent', 'teacher')).toBe(true);
    expect(isPending('reviewed', 'teacher')).toBe(false);
    expect(isPending('open', 'teacher')).toBe(false);
  });
});
