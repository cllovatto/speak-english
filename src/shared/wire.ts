export type Role = 'student' | 'teacher';

export const ROLES: readonly Role[] = ['student', 'teacher'];

export interface SubmissionInfo {
  readonly mime: string;
  readonly durationMs: number;
  readonly sentAt: string;
}

export interface FeedbackInfo {
  readonly text: string;
  readonly audio: { readonly mime: string; readonly durationMs: number } | null;
  readonly updatedAt: string;
  readonly seenAt: string | null;
}

export interface MissionState {
  readonly mission: number;
  readonly draft: string;
  readonly submission: SubmissionInfo | null;
  readonly feedback: FeedbackInfo | null;
}

export interface Progress {
  readonly role: Role;
  readonly missions: readonly MissionState[];
}

export interface SessionInfo {
  readonly role: Role;
}

export interface ApiError {
  readonly error: string;
}

export const LIMITS = {
  maxRecordingMs: 180_000,
  maxAudioBytes: 8 * 1024 * 1024,
  maxDraftChars: 5_000,
  maxFeedbackChars: 5_000,
} as const;

export const AUDIO_TYPES: readonly string[] = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'];

export const baseType = (contentType: string): string => (contentType.split(';')[0] ?? '').trim().toLowerCase();

export const isAudioType = (contentType: string): boolean => AUDIO_TYPES.includes(baseType(contentType));

export const LIVE_PATH = '/api/events';
export const LIVE_PING = 'ping';
export const LIVE_PONG = 'pong';

export type LiveKind = 'submitted' | 'feedback';

export interface LiveEvent {
  readonly type: LiveKind;
  readonly mission: number;
  readonly by: Role;
}

const LIVE_KINDS: readonly string[] = ['submitted', 'feedback'];

export function parseLiveEvent(data: unknown): LiveEvent | null {
  if (typeof data !== 'string') return null;
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const { type, mission, by } = value as Record<string, unknown>;
  if (typeof type !== 'string' || !LIVE_KINDS.includes(type)) return null;
  if (typeof mission !== 'number' || !Number.isInteger(mission) || mission < 0) return null;
  if (by !== 'student' && by !== 'teacher') return null;
  return { type: type as LiveKind, mission, by };
}
