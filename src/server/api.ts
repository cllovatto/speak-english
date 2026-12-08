/**
 * The JSON API. Every route after sign-in answers with the whole progress, so the page
 * replaces its state from the server's word instead of patching it and drifting.
 *
 * Who may do what:
 * - the student writes drafts and sends audio, on unlocked missions only, and may
 *   replace the audio until the teacher has given feedback;
 * - the teacher writes feedback, text and optional audio, on missions with audio;
 * - both read everything.
 */

import { isMissionIndex } from '../shared/missions.ts';
import { canRecord, isUnlocked } from '../shared/progress.ts';
import { LIMITS, baseType, isAudioType, type Role } from '../shared/wire.ts';
import {
  COOKIE,
  clearedCookie,
  readCookie,
  roleForPin,
  sessionCookie,
  signSession,
  verifySession,
  type Limiter,
} from './auth.ts';
import type { Config } from './config.ts';
import type { Audio, Store } from './store.ts';

export interface ApiContext {
  readonly config: Config;
  readonly store: Store;
  readonly limiter: Limiter;
  /** The caller's address, for the sign-in limit. */
  readonly ip: (req: Request) => string;
}

type Handler = (req: Request & { params: Record<string, string> }) => Response | Promise<Response>;

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export const fail = (status: number, error: string): Response => json({ error }, status);

/** The body as JSON, only when it says it is: a cross-site form cannot send that type without a preflight. */
async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if (baseType(req.headers.get('content-type') ?? '') !== 'application/json') return null;
  try {
    const body: unknown = await req.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The uploaded audio, or the response that refuses it. */
async function readAudio(req: Request): Promise<Audio | Response> {
  const type = req.headers.get('content-type') ?? '';
  if (!isAudioType(type)) return fail(415, 'expected an audio body');
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > LIMITS.maxAudioBytes) return fail(413, 'audio too large');
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength === 0) return fail(400, 'empty audio');
  if (bytes.byteLength > LIMITS.maxAudioBytes) return fail(413, 'audio too large');
  const durationMs = Number(req.headers.get('x-duration-ms'));
  /* The browser's own measure of what it recorded; a little over the cap is the recorder stopping a frame late. */
  if (!Number.isFinite(durationMs) || durationMs < 0 || durationMs > LIMITS.maxRecordingMs + 5_000) {
    return fail(400, 'missing or invalid X-Duration-Ms');
  }
  return { bytes, mime: type.trim().toLowerCase(), durationMs: Math.round(durationMs) };
}

const audioResponse = (audio: Audio | null): Response =>
  audio
    ? new Response(audio.bytes, {
        headers: {
          'Content-Type': audio.mime,
          'Cache-Control': 'private, no-store',
          'X-Duration-Ms': String(audio.durationMs),
        },
      })
    : fail(404, 'no audio');

export function createApi(ctx: ApiContext) {
  const { config, store, limiter } = ctx;

  const roleOf = (req: Request): Role | null =>
    verifySession(readCookie(req.headers.get('cookie'), COOKIE), config.sessionSecret);

  const progress = (role: Role): Response => json({ role, missions: store.progress() });

  /** A route for signed-in callers, optionally one role only, with the mission parameter checked. */
  const mission =
    (only: Role | null, run: (mission: number, role: Role, req: Request) => Response | Promise<Response>): Handler =>
    (req) => {
      const role = roleOf(req);
      if (!role) return fail(401, 'not signed in');
      if (only && role !== only) return fail(403, `only the ${only} can do this`);
      const index = Number(req.params['mission']);
      if (!isMissionIndex(index)) return fail(404, 'no such mission');
      return run(index, role, req);
    };

  /** The student's writes, refused on a mission still locked. */
  const unlocked = (index: number): Response | null =>
    isUnlocked(index, store.progress()) ? null : fail(403, 'mission locked');

  const hasSubmission = (index: number): Response | null =>
    store.progress()[index]?.submission ? null : fail(409, 'no audio from the student yet');

  return {
    '/api/health': { GET: (): Response => json({ ok: true }) },

    '/api/session': {
      GET: (req: Request): Response => {
        const role = roleOf(req);
        return role ? json({ role }) : fail(401, 'not signed in');
      },
      POST: async (req: Request): Promise<Response> => {
        const ip = ctx.ip(req);
        if (limiter.blocked(ip)) return fail(429, 'too many attempts');
        const body = await readJson(req);
        const pin = typeof body?.['pin'] === 'string' ? body['pin'].trim() : '';
        const role = roleForPin(pin, { student: config.studentPin, teacher: config.teacherPin });
        if (!role) {
          limiter.fail(ip);
          return fail(401, 'wrong pin');
        }
        limiter.reset(ip);
        const maxAge = config.sessionDays * 86_400;
        const token = signSession(role, config.sessionSecret, Date.now() + maxAge * 1000);
        return json({ role }, 200, { 'Set-Cookie': sessionCookie(token, maxAge, config.production) });
      },
      DELETE: (): Response =>
        new Response(null, { status: 204, headers: { 'Set-Cookie': clearedCookie(config.production) } }),
    },

    '/api/progress': {
      GET: (req: Request): Response => {
        const role = roleOf(req);
        return role ? progress(role) : fail(401, 'not signed in');
      },
    },

    '/api/missions/:mission/draft': {
      PUT: mission('student', async (index, role, req) => {
        const locked = unlocked(index);
        if (locked) return locked;
        const body = await readJson(req);
        const text = body?.['text'];
        if (typeof text !== 'string') return fail(400, 'expected { text }');
        if (text.length > LIMITS.maxDraftChars) return fail(413, 'text too long');
        store.saveDraft(index, text);
        return progress(role);
      }),
    },

    '/api/missions/:mission/audio': {
      GET: mission(null, (index) => audioResponse(store.submissionAudio(index))),
      PUT: mission('student', async (index, role, req) => {
        const locked = unlocked(index);
        if (locked) return locked;
        if (!canRecord(index, store.progress())) return fail(409, 'the teacher has already given feedback');
        const audio = await readAudio(req);
        if (audio instanceof Response) return audio;
        store.saveSubmission(index, audio);
        return progress(role);
      }),
    },

    '/api/missions/:mission/feedback': {
      PUT: mission('teacher', async (index, role, req) => {
        const missing = hasSubmission(index);
        if (missing) return missing;
        const body = await readJson(req);
        const text = body?.['text'];
        if (typeof text !== 'string') return fail(400, 'expected { text }');
        if (text.length > LIMITS.maxFeedbackChars) return fail(413, 'text too long');
        store.saveFeedbackText(index, text);
        return progress(role);
      }),
    },

    '/api/missions/:mission/feedback/audio': {
      GET: mission(null, (index) => audioResponse(store.feedbackAudio(index))),
      PUT: mission('teacher', async (index, role, req) => {
        const missing = hasSubmission(index);
        if (missing) return missing;
        const audio = await readAudio(req);
        if (audio instanceof Response) return audio;
        store.saveFeedbackAudio(index, audio);
        return progress(role);
      }),
      DELETE: mission('teacher', (index, role) => {
        store.clearFeedbackAudio(index);
        return progress(role);
      }),
    },

    '/api/missions/:mission/feedback/seen': {
      POST: mission('student', (index, role) => {
        store.markFeedbackSeen(index);
        return progress(role);
      }),
    },
  };
}
