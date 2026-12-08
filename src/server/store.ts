/**
 * Every query the app makes. The rules that decide whether a write is allowed live in
 * src/shared/progress.ts and are applied in api.ts; this layer only reads and writes.
 *
 * Upserts are `ON CONFLICT … DO UPDATE`, never `INSERT OR REPLACE`: the latter deletes
 * the old row first, and deleting a submission cascades to its feedback.
 */

import type { Database } from 'bun:sqlite';

import { MISSION_COUNT } from '../shared/missions.ts';
import type { FeedbackInfo, MissionState, SubmissionInfo } from '../shared/wire.ts';

export interface Audio {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly mime: string;
  readonly durationMs: number;
}

interface DraftRow {
  mission: number;
  text: string;
}
interface SubmissionRow {
  mission: number;
  mime: string;
  duration_ms: number;
  sent_at: string;
}
interface FeedbackRow {
  mission: number;
  text: string;
  audio_mime: string | null;
  audio_duration_ms: number | null;
  updated_at: string;
  seen_at: string | null;
}

const now = (): string => new Date().toISOString();

export function createStore(db: Database) {
  const q = {
    drafts: db.query<DraftRow, []>('SELECT mission, text FROM drafts'),
    /* Every column but the blob: the list is read on every page load, the audio only when played. */
    submissions: db.query<SubmissionRow, []>('SELECT mission, mime, duration_ms, sent_at FROM submissions'),
    feedback: db.query<FeedbackRow, []>(
      'SELECT mission, text, audio_mime, audio_duration_ms, updated_at, seen_at FROM feedback',
    ),
    saveDraft: db.query(
      `INSERT INTO drafts (mission, text, updated_at) VALUES ($mission, $text, $at)
       ON CONFLICT (mission) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`,
    ),
    saveSubmission: db.query(
      `INSERT INTO submissions (mission, audio, mime, duration_ms, sent_at) VALUES ($mission, $audio, $mime, $duration, $at)
       ON CONFLICT (mission) DO UPDATE SET audio = excluded.audio, mime = excluded.mime,
         duration_ms = excluded.duration_ms, sent_at = excluded.sent_at`,
    ),
    submissionAudio: db.query<{ audio: Uint8Array<ArrayBuffer>; mime: string; duration_ms: number }, [number]>(
      'SELECT audio, mime, duration_ms FROM submissions WHERE mission = ?',
    ),
    saveFeedbackText: db.query(
      `INSERT INTO feedback (mission, text, updated_at) VALUES ($mission, $text, $at)
       ON CONFLICT (mission) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at, seen_at = NULL`,
    ),
    saveFeedbackAudio: db.query(
      `INSERT INTO feedback (mission, audio, audio_mime, audio_duration_ms, updated_at)
         VALUES ($mission, $audio, $mime, $duration, $at)
       ON CONFLICT (mission) DO UPDATE SET audio = excluded.audio, audio_mime = excluded.audio_mime,
         audio_duration_ms = excluded.audio_duration_ms, updated_at = excluded.updated_at, seen_at = NULL`,
    ),
    clearFeedbackAudio: db.query(
      `UPDATE feedback SET audio = NULL, audio_mime = NULL, audio_duration_ms = NULL, updated_at = $at
       WHERE mission = $mission`,
    ),
    feedbackAudio: db.query<
      { audio: Uint8Array<ArrayBuffer> | null; audio_mime: string | null; audio_duration_ms: number | null },
      [number]
    >('SELECT audio, audio_mime, audio_duration_ms FROM feedback WHERE mission = ?'),
    markSeen: db.query('UPDATE feedback SET seen_at = $at WHERE mission = $mission AND seen_at IS NULL'),
  };

  return {
    /** The whole progress, one entry per mission in order, whatever the tables hold. */
    progress(): MissionState[] {
      const drafts = new Map(q.drafts.all().map((r) => [r.mission, r.text]));
      const submissions = new Map<number, SubmissionInfo>(
        q.submissions.all().map((r) => [r.mission, { mime: r.mime, durationMs: r.duration_ms, sentAt: r.sent_at }]),
      );
      const feedback = new Map<number, FeedbackInfo>(
        q.feedback.all().map((r) => [
          r.mission,
          {
            text: r.text,
            audio: r.audio_mime === null ? null : { mime: r.audio_mime, durationMs: r.audio_duration_ms ?? 0 },
            updatedAt: r.updated_at,
            seenAt: r.seen_at,
          },
        ]),
      );
      return Array.from({ length: MISSION_COUNT }, (_, mission) => ({
        mission,
        draft: drafts.get(mission) ?? '',
        submission: submissions.get(mission) ?? null,
        feedback: feedback.get(mission) ?? null,
      }));
    },

    saveDraft(mission: number, text: string): void {
      q.saveDraft.run({ mission, text, at: now() });
    },

    saveSubmission(mission: number, audio: Audio): void {
      q.saveSubmission.run({ mission, audio: audio.bytes, mime: audio.mime, duration: audio.durationMs, at: now() });
    },

    submissionAudio(mission: number): Audio | null {
      const row = q.submissionAudio.get(mission);
      return row ? { bytes: row.audio, mime: row.mime, durationMs: row.duration_ms } : null;
    },

    saveFeedbackText(mission: number, text: string): void {
      q.saveFeedbackText.run({ mission, text, at: now() });
    },

    saveFeedbackAudio(mission: number, audio: Audio): void {
      q.saveFeedbackAudio.run({ mission, audio: audio.bytes, mime: audio.mime, duration: audio.durationMs, at: now() });
    },

    clearFeedbackAudio(mission: number): void {
      q.clearFeedbackAudio.run({ mission, at: now() });
    },

    feedbackAudio(mission: number): Audio | null {
      const row = q.feedbackAudio.get(mission);
      if (!row?.audio || !row.audio_mime) return null;
      return { bytes: row.audio, mime: row.audio_mime, durationMs: row.audio_duration_ms ?? 0 };
    },

    markFeedbackSeen(mission: number): void {
      q.markSeen.run({ mission, at: now() });
    },
  };
}

export type Store = ReturnType<typeof createStore>;
