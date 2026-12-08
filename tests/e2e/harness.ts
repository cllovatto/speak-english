/**
 * One app per test file: its own server on a free port, its own SQLite file, its own
 * bundle, its own browser views. A file's tests share them and run in order, the way a
 * student's days do; files do not share anything, so `bun test` may run them side by side.
 */

import { afterAll, beforeAll } from 'bun:test';
import { rmSync } from 'node:fs';

import { PINS, buildBundle, startApp, type TestApp } from '../support.ts';
import { click, open, settle, typeInto, waitUntil, type OpenOptions, type View } from './webview.ts';

export const APP = `document.querySelector('se-app').shadowRoot`;
export const tid = (name: string, narrow = ''): string => `[data-testid="${name}"]${narrow}`;
export const inApp = (name: string, narrow = ''): string => `${APP}.querySelector('${tid(name, narrow)}')`;

export const MISSION_HOST = (i: number): string => `${APP}.querySelector('se-mission[data-mission="${i}"]')`;
export const MISSION = (i: number): string => `${MISSION_HOST(i)}.shadowRoot`;
export const inMission = (i: number, name: string, narrow = ''): string =>
  `${MISSION(i)}.querySelector('${tid(name, narrow)}')`;
export const RECORDER = (i: number): string => `${MISSION(i)}.querySelector('se-recorder').shadowRoot`;
export const inRecorder = (i: number, name: string): string => `${RECORDER(i)}.querySelector('${tid(name)}')`;
export const FEEDBACK = (i: number): string => `${MISSION(i)}.querySelector('se-feedback').shadowRoot`;
export const inFeedback = (i: number, name: string): string => `${FEEDBACK(i)}.querySelector('${tid(name)}')`;
export const LOGIN = `${APP}.querySelector('se-login').shadowRoot`;

export interface Group {
  readonly app: () => TestApp;
  readonly url: () => string;
  /** A new browser view on this group's server; closed with the group. */
  readonly view: (options?: OpenOptions) => Promise<View>;
}

export function group(): Group {
  let app: TestApp | undefined;
  let dist = '';
  const views: View[] = [];

  beforeAll(async () => {
    dist = await buildBundle();
    app = startApp({ distDir: dist });
  });

  afterAll(() => {
    for (const v of views) v.close();
    app?.stop();
    rmSync(dist, { recursive: true, force: true });
  });

  const need = (): TestApp => {
    if (!app) throw new Error('the group has not started');
    return app;
  };

  return {
    app: need,
    url: () => need().url,
    view: async (options) => {
      const v = await open(`${need().url}/`, options);
      views.push(v);
      return v;
    },
  };
}

/** Sign in through the PIN screen, as a person would. */
export async function signIn(view: View, role: keyof typeof PINS): Promise<void> {
  await waitUntil(view, `!!${APP}.querySelector('se-login')`);
  await typeInto(view, `${LOGIN}.querySelector('${tid('pin')}')`, PINS[role]);
  await settle(view);
  await click(view, `${LOGIN}.querySelector('${tid('login-submit')}')`);
  await waitUntil(view, `!!${inApp('missions')}`);
  await settle(view);
}

/** Open a mission by tapping its header, unless it is open already. */
export async function openMission(view: View, i: number): Promise<void> {
  if (await view.evaluate(`${MISSION_HOST(i)}.open`)) return;
  await click(view, inMission(i, 'mission-toggle'));
  await waitUntil(view, `${MISSION_HOST(i)}.open`);
  await settle(view);
}

/** Record about `ms` of the fake microphone, stop, and send it. */
export async function recordAndSend(view: View, i: number, ms = 1200): Promise<void> {
  await click(view, inRecorder(i, 'record'));
  await waitUntil(view, `!!${inRecorder(i, 'stop')}`);
  await Bun.sleep(ms);
  await click(view, inRecorder(i, 'stop'));
  await waitUntil(view, `!!${inRecorder(i, 'send')}`);
  await click(view, inRecorder(i, 'send'));
  await waitUntil(view, `!${inRecorder(i, 'send')}`);
  await settle(view);
}
