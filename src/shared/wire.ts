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
