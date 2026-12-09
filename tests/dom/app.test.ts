import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/app.ts';
import { isPending, type SeApp } from '../../src/client/components/app.ts';
import type { SeMission } from '../../src/client/components/mission.ts';
import { t } from '../../src/shared/strings.ts';
import {
  SUBMISSION,
  $,
  $$,
  fakeApi,
  fakeLive,
  feedback,
  mount,
  progress,
  settled,
  text,
  type FakeApi,
  type FakeLive,
} from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

async function app(api: FakeApi, live: FakeLive = fakeLive()): Promise<SeApp> {
  const el = mount<SeApp>('se-app', { api, live: live.connect });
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

  test('all done, the next button becomes the game, without any confetti on load', async () => {
    const el = await app(fakeApi(progress('student', 40)));
    expect(text($(el, '[data-testid="message"]'))).toBe(t.progress.allDone);
    expect($(el, '[data-testid="next"]')).toBeNull();
    expect($(el, 'se-confetti')).toBeNull();
    expect($(el, 'se-game')).toBeNull();
    const play = $<HTMLButtonElement>(el, '[data-testid="play"]')!;
    expect(text(play)).toBe(t.game.play);
    expect(play.getAttribute('aria-label')).toBe(t.game.playLabel);
    play.click();
    await settled(el);
    expect($(el, 'se-game')).not.toBeNull();
    expect($(el, 'se-confetti')).toBeNull();
  });
});

describe('sending the last mission', () => {
  const sendLast = async (el: SeApp, after = 40): Promise<void> => {
    missionEl(el, 39).dispatchEvent(
      new CustomEvent('progress', { detail: progress(el.viewer, after), bubbles: true, composed: true }),
    );
    await settled(el);
  };

  test('throws confetti, then opens the game; leaving it closes it', async () => {
    const el = await app(fakeApi(progress('student', 39)));
    expect($(el, '[data-testid="play"]')).toBeNull();
    await sendLast(el);
    const confetti = $(el, 'se-confetti')!;
    expect(confetti).not.toBeNull();
    expect($(el, 'se-game')).toBeNull();
    confetti.dispatchEvent(new CustomEvent('confetti-done'));
    await settled(el);
    expect($(el, 'se-confetti')).toBeNull();
    const game = $(el, 'se-game')!;
    expect(game).not.toBeNull();
    game.dispatchEvent(new CustomEvent('game-close', { bubbles: true, composed: true }));
    await settled(el);
    expect($(el, 'se-game')).toBeNull();
    expect($(el, '[data-testid="play"]')).not.toBeNull();
  });

  test('without confetti for anyone who asked for less motion', async () => {
    const original = globalThis.matchMedia;
    globalThis.matchMedia = ((query: string) => ({ ...original(query), matches: query.includes('reduce') })) as never;
    try {
      const el = await app(fakeApi(progress('student', 39)));
      await sendLast(el);
      expect($(el, 'se-confetti')).toBeNull();
      expect($(el, 'se-game')).not.toBeNull();
    } finally {
      globalThis.matchMedia = original;
    }
  });

  test('replacing an audio when everything was already sent does not celebrate again', async () => {
    const el = await app(fakeApi(progress('student', 40)));
    await sendLast(el, 40);
    expect($(el, 'se-confetti')).toBeNull();
  });

  test('the teacher never gets it', async () => {
    const el = await app(fakeApi(progress('teacher', 39)));
    await sendLast(el);
    expect($(el, 'se-confetti')).toBeNull();
    expect($(el, '[data-testid="play"]')).toBeNull();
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

describe('mission anchors', () => {
  afterEach(() => {
    history.replaceState(null, '', '/');
  });

  const arriveAt = async (url: string): Promise<void> => {
    history.replaceState(null, '', url);
    await new Promise((resolve) => setTimeout(resolve, 10));
  };

  const scrolled = (): { targets: Element[]; restore: () => void } => {
    const original = HTMLElement.prototype.scrollIntoView;
    const targets: Element[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      targets.push(this);
    };
    return { targets, restore: () => (HTMLElement.prototype.scrollIntoView = original) };
  };

  test('a link to a mission opens it and scrolls to it', async () => {
    const spy = scrolled();
    try {
      await arriveAt('/#mission-3');
      const el = await app(fakeApi(progress('student', 5)));
      await settled(el);
      expect(missionEl(el, 2).open).toBe(true);
      expect(spy.targets).toContain(missionEl(el, 2));
    } finally {
      spy.restore();
    }
  });

  test('changing the anchor opens that mission', async () => {
    const el = await app(fakeApi(progress('student', 5)));
    history.replaceState(null, '', '/#mission-5');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await settled(el);
    expect(missionEl(el, 4).open).toBe(true);
  });

  test('opening a mission puts its anchor in the address, closing takes it out', async () => {
    const el = await app(fakeApi(progress('student', 5)));
    const toggle = (mission: number, open: boolean) =>
      missionEl(el, mission).dispatchEvent(
        new CustomEvent('toggle-mission', { detail: { mission, open }, bubbles: true, composed: true }),
      );
    toggle(1, true);
    await settled(el);
    expect(location.hash).toBe('#mission-2');
    toggle(3, true);
    await settled(el);
    expect(location.hash).toBe('#mission-4');
    toggle(1, false);
    await settled(el);
    expect(location.hash).toBe('#mission-4');
    toggle(3, false);
    await settled(el);
    expect(location.hash).toBe('');
  });

  test('a locked mission is shown but stays closed', async () => {
    const spy = scrolled();
    try {
      await arriveAt('/#mission-20');
      const el = await app(fakeApi(progress('student', 2)));
      await settled(el);
      expect(missionEl(el, 19).open).toBe(false);
      expect(spy.targets).toContain(missionEl(el, 19));
    } finally {
      spy.restore();
    }
  });

  test('a mission hidden by the pending filter is brought back', async () => {
    const el = await app(fakeApi(progress('student', 5)));
    $<HTMLButtonElement>(el, '[data-testid="filter"]')!.click();
    await settled(el);
    expect(slotClosed(el, 0)).toBe(true);
    history.replaceState(null, '', '/#mission-1');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await settled(el);
    expect(slotClosed(el, 0)).toBe(false);
    expect(missionEl(el, 0).open).toBe(true);
  });

  test('signing in follows the anchor the link had', async () => {
    const api = fakeApi(progress('student', 5));
    api.failWith = 401;
    await arriveAt('/#mission-4');
    const el = await app(api);
    expect(el.phase).toBe('login');
    api.failWith = null;
    await el.load();
    await settled(el);
    expect(missionEl(el, 3).open).toBe(true);
  });

  test('signing out clears the anchor, so the next person starts at the top', async () => {
    await arriveAt('/#mission-2');
    const el = await app(fakeApi(progress('student', 5)));
    expect(missionEl(el, 1).open).toBe(true);
    $<HTMLButtonElement>(el, '[data-testid="logout"]')!.click();
    await settled(el);
    expect(location.hash).toBe('');
  });

  test('anything else in the anchor is ignored', async () => {
    await arriveAt('/#mission-99');
    const el = await app(fakeApi(progress('student', 5)));
    expect([...Array(40).keys()].some((i) => missionEl(el, i).open)).toBe(false);
  });
});

describe('live updates', () => {
  afterEach(() => {
    history.replaceState(null, '', '/');
  });

  const calls = (api: FakeApi, method: string): number => api.calls.filter((c) => c.method === method).length;
  const shown = (el: SeApp): boolean => !$(el, '[data-testid="toast"]')!.hasAttribute('data-hidden');
  const ping = { type: 'submitted', mission: 0, by: 'student' } as const;

  test('connect once signed in, and not before', async () => {
    const api = fakeApi(progress('student', 2));
    api.failWith = 401;
    const live = fakeLive();
    const el = await app(api, live);
    expect(live.connections).toBe(0);
    api.failWith = null;
    await el.load();
    expect(live.connections).toBe(1);
    await el.load();
    expect(live.connections).toBe(1);
  });

  test('the teacher hears about new audio and can jump to it', async () => {
    const api = fakeApi(progress('teacher', 3));
    const live = fakeLive();
    const el = await app(api, live);
    expect(shown(el)).toBe(false);
    api.next = progress('teacher', 4);
    live.handlers!.onEvent({ type: 'submitted', mission: 3, by: 'student' });
    await settled(el);
    expect(shown(el)).toBe(true);
    expect(text($(el, '[data-testid="toast-text"]'))).toBe(t.live.submitted(3));
    $<HTMLButtonElement>(el, '[data-testid="toast-go"]')!.click();
    await settled(el);
    expect(missionEl(el, 3).open).toBe(true);
    expect(location.hash).toBe('#mission-4');
    expect(shown(el)).toBe(false);
  });

  test('the student hears about feedback', async () => {
    const api = fakeApi(progress('student', 3));
    const live = fakeLive();
    const el = await app(api, live);
    api.next = progress('student', 3, { 1: { feedback: feedback() } });
    live.handlers!.onEvent({ type: 'feedback', mission: 1, by: 'teacher' });
    await settled(el);
    expect(text($(el, '[data-testid="toast-text"]'))).toBe(t.live.feedback(1));
  });

  test('their own changes from another tab refresh quietly', async () => {
    const api = fakeApi(progress('student', 3));
    const live = fakeLive();
    const el = await app(api, live);
    const before = calls(api, 'progress');
    api.next = progress('student', 4);
    live.handlers!.onEvent({ type: 'submitted', mission: 3, by: 'student' });
    await settled(el);
    expect(calls(api, 'progress')).toBe(before + 1);
    expect(missionEl(el, 3).status).toBe('sent');
    expect(shown(el)).toBe(false);
  });

  test('a message that never arrived is announced when the page catches up', async () => {
    const api = fakeApi(progress('teacher', 3));
    const live = fakeLive();
    const el = await app(api, live);
    api.next = progress('teacher', 5);
    live.handlers!.onCatchUp();
    await settled(el);
    expect(shown(el)).toBe(true);
    expect(text($(el, '[data-testid="toast-text"]'))).toBe(t.live.submitted(4));
  });

  test('a regular check finds changes even with no message at all', async () => {
    const api = fakeApi(progress('student', 3));
    const live = fakeLive();
    const el = mount<SeApp>('se-app', { api, live: live.connect, pollMs: 20 });
    await settled(el);
    api.next = progress('student', 3, { 2: { feedback: feedback() } });
    await Bun.sleep(60);
    await settled(el);
    expect(text($(el, '[data-testid="toast-text"]'))).toBe(t.live.feedback(2));
  });

  test('the notice can be closed, and closes by itself', async () => {
    const api = fakeApi(progress('teacher', 2));
    const live = fakeLive();
    const el = await app(api, live);
    api.next = progress('teacher', 3);
    live.handlers!.onEvent(ping);
    await settled(el);
    $<HTMLButtonElement>(el, '[data-testid="toast-close"]')!.click();
    await settled(el);
    expect(shown(el)).toBe(false);
    expect($(el, '[data-testid="toast-close"]')!.getAttribute('aria-label')).toBe(t.live.closeLabel);
    el.alertMs = 20;
    api.next = progress('teacher', 4);
    live.handlers!.onEvent(ping);
    await settled(el);
    expect(shown(el)).toBe(true);
    await Bun.sleep(40);
    await settled(el);
    expect(shown(el)).toBe(false);
  });

  test('when several things changed, the newest is shown', async () => {
    const api = fakeApi(progress('teacher', 3));
    const live = fakeLive();
    const el = await app(api, live);
    api.next = progress('teacher', 5, { 3: { submission: { ...SUBMISSION, sentAt: '2026-12-09T00:00:00.000Z' } } });
    live.handlers!.onEvent(ping);
    await settled(el);
    expect(text($(el, '[data-testid="toast-text"]'))).toBe(t.live.submitted(3));
  });

  test('nothing new, no notice', async () => {
    const api = fakeApi(progress('teacher', 3));
    const live = fakeLive();
    const el = await app(api, live);
    live.handlers!.onEvent(ping);
    await settled(el);
    expect(shown(el)).toBe(false);
  });

  test('signing out hangs up, stops checking and hides the notice', async () => {
    const api = fakeApi(progress('teacher', 3));
    const live = fakeLive();
    const el = mount<SeApp>('se-app', { api, live: live.connect, pollMs: 20 });
    await settled(el);
    $<HTMLButtonElement>(el, '[data-testid="logout"]')!.click();
    await settled(el);
    expect(live.closed).toBe(1);
    const after = calls(api, 'progress');
    await Bun.sleep(60);
    expect(calls(api, 'progress')).toBe(after);
    expect($(el, '[data-testid="toast"]')).toBeNull();
  });
});
