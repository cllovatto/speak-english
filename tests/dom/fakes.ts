import { MISSION_COUNT } from '../../src/shared/missions.ts';
import type { FeedbackInfo, MissionState, Progress, Role } from '../../src/shared/wire.ts';
import type { Api } from '../../src/client/api.ts';
import { ApiError } from '../../src/client/api.ts';
import type { Recording } from '../../src/client/recorder.ts';
import type { Cue, Sound } from '../../src/client/game/sound.ts';
import type { LiveConnector, LiveHandlers } from '../../src/client/live.ts';

export const SUBMISSION = { mime: 'audio/webm', durationMs: 42_000, sentAt: '2026-12-01T10:00:00.000Z' };

export const feedback = (over: Partial<FeedbackInfo> = {}): FeedbackInfo => ({
  text: 'Great job!',
  audio: null,
  updatedAt: '2026-12-01T11:00:00.000Z',
  seenAt: null,
  ...over,
});

export function missions(sent: number, over: Record<number, Partial<MissionState>> = {}): MissionState[] {
  return Array.from({ length: MISSION_COUNT }, (_, mission) => ({
    mission,
    draft: '',
    submission: mission < sent ? SUBMISSION : null,
    feedback: null,
    ...over[mission],
  }));
}

export const progress = (role: Role, sent = 0, over: Record<number, Partial<MissionState>> = {}): Progress => ({
  role,
  missions: missions(sent, over),
});

export interface FakeApi extends Api {
  readonly calls: { method: string; args: unknown[] }[];
  next: Progress;
  failWith: number | null;
}

export function fakeApi(initial: Progress = progress('student')): FakeApi {
  const api = {
    calls: [] as { method: string; args: unknown[] }[],
    next: initial,
    failWith: null as number | null,
  };
  const call =
    <T>(method: string, answer: () => T) =>
    async (...args: unknown[]): Promise<T> => {
      api.calls.push({ method, args });
      await Promise.resolve();
      if (api.failWith !== null) throw new ApiError(api.failWith, 'fake failure');
      return answer();
    };
  return Object.assign(api, {
    session: call('session', () => api.next.role),
    login: call('login', () => api.next.role),
    logout: call('logout', () => undefined),
    progress: call('progress', () => api.next),
    saveDraft: call('saveDraft', () => api.next),
    sendAudio: call('sendAudio', () => api.next),
    saveFeedback: call('saveFeedback', () => api.next),
    sendFeedbackAudio: call('sendFeedbackAudio', () => api.next),
    removeFeedbackAudio: call('removeFeedbackAudio', () => api.next),
    markSeen: call('markSeen', () => api.next),
    audio: call('audio', () => new Blob([new Uint8Array(8)], { type: 'audio/webm' })),
  }) as FakeApi;
}

export function fakeRecording(durationMs = 4_000): Recording & { stopped: boolean } {
  let finish: (take: { blob: Blob; durationMs: number }) => void = () => {};
  const done = new Promise<{ blob: Blob; durationMs: number }>((resolve) => (finish = resolve));
  const recording = {
    stopped: false,
    done,
    stop() {
      recording.stopped = true;
      finish({ blob: new Blob([new Uint8Array(16)], { type: 'audio/webm' }), durationMs });
    },
    level: () => 0.5,
    elapsed: () => 1_500,
  };
  return recording;
}

export async function settled(el: Element): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await (el as unknown as { updateComplete?: Promise<unknown> }).updateComplete;
    for (const child of (el.shadowRoot?.querySelectorAll('*') ?? []) as Iterable<Element>) {
      await (child as unknown as { updateComplete?: Promise<unknown> }).updateComplete;
    }
    await new Promise((r) => setTimeout(r, 0));
  }
}

export const $ = <T extends Element = HTMLElement>(root: Element, selector: string): T | null =>
  root.shadowRoot?.querySelector<T>(selector) ?? null;

export const $$ = (root: Element, selector: string): Element[] => [
  ...(root.shadowRoot?.querySelectorAll(selector) ?? []),
];

export const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

export function mount<T extends HTMLElement>(tag: string, props: Partial<T> = {}): T {
  const el = document.createElement(tag) as T;
  Object.assign(el, props);
  document.body.append(el);
  return el;
}

export interface FakeSound extends Sound {
  readonly played: Cue[];
  stops: number;
  unlocks: number;
}

export function fakeSound(muted = false): FakeSound {
  let isMuted = muted;
  const s: FakeSound = {
    played: [],
    stops: 0,
    unlocks: 0,
    get muted() {
      return isMuted;
    },
    state: 'running',
    play(cue) {
      if (!isMuted) s.played.push(cue);
    },
    setMuted(next) {
      isMuted = next;
    },
    unlock() {
      s.unlocks++;
    },
    stop() {
      s.stops++;
    },
  };
  return s;
}

export interface FakeLive {
  readonly connect: LiveConnector;
  handlers: LiveHandlers | null;
  connections: number;
  closed: number;
}

export function fakeLive(): FakeLive {
  const live: FakeLive = {
    handlers: null,
    connections: 0,
    closed: 0,
    connect: (handlers) => {
      live.handlers = handlers;
      live.connections++;
      return {
        close: () => {
          live.closed++;
        },
      };
    },
  };
  return live;
}
