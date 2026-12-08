/**
 * What crosses the wire between the server and the page. One definition, imported by
 * both ends, so a renamed field fails the typecheck on the side that forgot it.
 */

export type Role = 'student' | 'teacher';

export const ROLES: readonly Role[] = ['student', 'teacher'];

export interface SubmissionInfo {
  readonly mime: string;
  readonly durationMs: number;
  /** ISO 8601. */
  readonly sentAt: string;
}

export interface FeedbackInfo {
  readonly text: string;
  readonly audio: { readonly mime: string; readonly durationMs: number } | null;
  /** ISO 8601. */
  readonly updatedAt: string;
  /** When the student opened it; null while it is new to them. ISO 8601. */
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
  /** One per mission, in mission order, always the full list. */
  readonly missions: readonly MissionState[];
}

export interface SessionInfo {
  readonly role: Role;
}

export interface ApiError {
  readonly error: string;
}

/** The ceilings both ends enforce: the page stops recording, the server refuses more. */
export const LIMITS = {
  /** The longest recording; the brief asks for 30 to 60 seconds, so this leaves room for a retake. */
  maxRecordingMs: 180_000,
  /** An Opus or AAC voice note runs well under 1 MB a minute; this is a generous cap on one upload. */
  maxAudioBytes: 8 * 1024 * 1024,
  maxDraftChars: 5_000,
  maxFeedbackChars: 5_000,
} as const;

/** Audio types a browser's MediaRecorder produces, which is all the server accepts. */
export const AUDIO_TYPES: readonly string[] = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'];

/** The base type of a Content-Type (`audio/webm;codecs=opus` → `audio/webm`), lower-cased. */
export const baseType = (contentType: string): string => (contentType.split(';')[0] ?? '').trim().toLowerCase();

export const isAudioType = (contentType: string): boolean => AUDIO_TYPES.includes(baseType(contentType));
