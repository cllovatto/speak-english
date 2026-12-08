/**
 * The page's side of the API. Components take one of these as a property rather than
 * calling `fetch` themselves, so the DOM tier hands them a fake and the app hands them
 * the real one.
 */

import type { Progress, Role, SessionInfo } from '../shared/wire.ts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface Api {
  session(): Promise<Role | null>;
  login(pin: string): Promise<Role>;
  logout(): Promise<void>;
  progress(): Promise<Progress>;
  saveDraft(mission: number, text: string): Promise<Progress>;
  sendAudio(mission: number, audio: Blob, durationMs: number): Promise<Progress>;
  saveFeedback(mission: number, text: string): Promise<Progress>;
  sendFeedbackAudio(mission: number, audio: Blob, durationMs: number): Promise<Progress>;
  removeFeedbackAudio(mission: number): Promise<Progress>;
  markSeen(mission: number): Promise<Progress>;
  /** The bytes of a stored recording, fetched with the session cookie. */
  audio(path: string): Promise<Blob>;
}

export const audioPath = {
  submission: (mission: number): string => `/api/missions/${mission}/audio`,
  feedback: (mission: number): string => `/api/missions/${mission}/feedback/audio`,
};

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiOptions {
  readonly fetch?: Fetch;
  /** Called on any 401 after sign-in, which is the session having ended. */
  readonly onUnauthorized?: () => void;
}

export function createApi(options: ApiOptions = {}): Api {
  const doFetch: Fetch = options.fetch ?? ((input, init) => fetch(input, init));

  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const res = await doFetch(path, { credentials: 'same-origin', ...init });
    if (res.ok) return res;
    let message = res.statusText;
    try {
      message = ((await res.json()) as { error?: string }).error ?? message;
    } catch {
      /* not JSON: keep the status text */
    }
    if (res.status === 401 && path !== '/api/session') options.onUnauthorized?.();
    throw new ApiError(res.status, message);
  }

  const sendJson = async <T>(method: string, path: string, body: unknown): Promise<T> =>
    (
      await call(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    ).json() as Promise<T>;

  const sendBlob = async (path: string, audio: Blob, durationMs: number): Promise<Progress> =>
    (
      await call(path, {
        method: 'PUT',
        headers: { 'Content-Type': audio.type || 'audio/webm', 'X-Duration-Ms': String(Math.round(durationMs)) },
        body: audio,
      })
    ).json() as Promise<Progress>;

  return {
    async session() {
      try {
        return ((await (await call('/api/session')).json()) as SessionInfo).role;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    async login(pin) {
      return (await sendJson<SessionInfo>('POST', '/api/session', { pin })).role;
    },
    async logout() {
      await call('/api/session', { method: 'DELETE' });
    },
    async progress() {
      return (await call('/api/progress')).json() as Promise<Progress>;
    },
    saveDraft: (mission, text) => sendJson('PUT', `/api/missions/${mission}/draft`, { text }),
    sendAudio: (mission, audio, durationMs) => sendBlob(audioPath.submission(mission), audio, durationMs),
    saveFeedback: (mission, text) => sendJson('PUT', `/api/missions/${mission}/feedback`, { text }),
    sendFeedbackAudio: (mission, audio, durationMs) => sendBlob(audioPath.feedback(mission), audio, durationMs),
    async removeFeedbackAudio(mission) {
      return (await call(audioPath.feedback(mission), { method: 'DELETE' })).json() as Promise<Progress>;
    },
    async markSeen(mission) {
      return (await call(`/api/missions/${mission}/feedback/seen`, { method: 'POST' })).json() as Promise<Progress>;
    },
    async audio(path) {
      return (await call(path)).blob();
    },
  };
}
