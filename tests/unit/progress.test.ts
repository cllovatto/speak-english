import { describe, expect, test } from 'bun:test';

import { MISSION_COUNT } from '../../src/shared/missions.ts';
import {
  awaitingFeedback,
  canRecord,
  changesBy,
  currentMission,
  hasFeedback,
  isUnlocked,
  percent,
  sentCount,
  statusOf,
  unseenFeedback,
  weekCounts,
} from '../../src/shared/progress.ts';
import type { FeedbackInfo, MissionState } from '../../src/shared/wire.ts';

const SUBMISSION = { mime: 'audio/webm', durationMs: 40_000, sentAt: '2026-12-01T10:00:00.000Z' };
const feedback = (over: Partial<FeedbackInfo> = {}): FeedbackInfo => ({
  text: 'Good job!',
  audio: null,
  updatedAt: '2026-12-01T11:00:00.000Z',
  seenAt: null,
  ...over,
});

function progress(sent: number, over: Record<number, Partial<MissionState>> = {}): MissionState[] {
  return Array.from({ length: MISSION_COUNT }, (_, mission) => ({
    mission,
    draft: '',
    submission: mission < sent ? SUBMISSION : null,
    feedback: null,
    ...over[mission],
  }));
}

describe('the unlock rule', () => {
  test('mission 1 is always open', () => {
    expect(isUnlocked(0, progress(0))).toBe(true);
  });

  test('the next mission opens only once the one before has audio sent', () => {
    expect(isUnlocked(1, progress(0))).toBe(false);
    expect(isUnlocked(1, progress(1))).toBe(true);
    expect(isUnlocked(2, progress(1))).toBe(false);
  });

  test('a draft without audio does not unlock anything', () => {
    expect(isUnlocked(1, progress(0, { 0: { draft: 'My favorite video game is…' } }))).toBe(false);
  });

  test('feedback is not needed to move on', () => {
    expect(isUnlocked(2, progress(2))).toBe(true);
  });
});

describe('statuses', () => {
  test('locked, open, sent and reviewed', () => {
    const p = progress(2, { 0: { feedback: feedback() } });
    expect(statusOf(0, p)).toBe('reviewed');
    expect(statusOf(1, p)).toBe('sent');
    expect(statusOf(2, p)).toBe('open');
    expect(statusOf(3, p)).toBe('locked');
  });

  test('an empty comment with no audio is not feedback, and does not freeze the recording', () => {
    const p = progress(1, { 0: { feedback: feedback({ text: '   ' }) } });
    expect(hasFeedback(p[0]!)).toBe(false);
    expect(statusOf(0, p)).toBe('sent');
    expect(canRecord(0, p)).toBe(true);
  });

  test('an audio reply alone is feedback', () => {
    const p = progress(1, { 0: { feedback: feedback({ text: '', audio: { mime: 'audio/mp4', durationMs: 5000 } }) } });
    expect(statusOf(0, p)).toBe('reviewed');
  });

  test('the student records an open or sent mission, not a locked or reviewed one', () => {
    const p = progress(2, { 0: { feedback: feedback() } });
    expect(canRecord(0, p)).toBe(false);
    expect(canRecord(1, p)).toBe(true);
    expect(canRecord(2, p)).toBe(true);
    expect(canRecord(3, p)).toBe(false);
  });

  test('an index past the end is locked', () => {
    expect(statusOf(MISSION_COUNT, progress(MISSION_COUNT))).toBe('locked');
  });
});

describe('counts', () => {
  test('current mission, sent count and percentage', () => {
    expect(currentMission(progress(0))).toBe(0);
    expect(currentMission(progress(7))).toBe(7);
    expect(currentMission(progress(MISSION_COUNT))).toBeNull();
    expect(sentCount(progress(7))).toBe(7);
    expect(percent(progress(0))).toBe(0);
    expect(percent(progress(10))).toBe(25);
    expect(percent(progress(MISSION_COUNT))).toBe(100);
  });

  test('sent missions per week', () => {
    expect(weekCounts(progress(7))).toEqual([5, 2, 0, 0, 0, 0, 0, 0]);
    expect(weekCounts(progress(MISSION_COUNT))).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
  });

  test('what the teacher has to review, and what the student has not read', () => {
    const p = progress(3, {
      0: { feedback: feedback({ seenAt: '2026-12-02T00:00:00.000Z' }) },
      1: { feedback: feedback() },
    });
    expect(awaitingFeedback(p)).toEqual([2]);
    expect(unseenFeedback(p)).toEqual([1]);
  });
});

describe('what the other person changed', () => {
  const sub = (sentAt: string) => ({ mime: 'audio/webm', durationMs: 1000, sentAt });
  const fb = (updatedAt: string, over: Partial<FeedbackInfo> = {}): FeedbackInfo => ({
    text: 'Good',
    audio: null,
    updatedAt,
    seenAt: null,
    ...over,
  });
  const state = (mission: number, over: Partial<MissionState> = {}): MissionState => ({
    mission,
    draft: '',
    submission: null,
    feedback: null,
    ...over,
  });

  test('the teacher learns of new and replaced recordings, oldest first', () => {
    const before = [state(0, { submission: sub('2026-01-01T10:00:00Z') }), state(1), state(2)];
    const after = [
      state(0, { submission: sub('2026-01-02T10:00:00Z') }),
      state(1, { submission: sub('2026-01-01T12:00:00Z') }),
      state(2),
    ];
    expect(changesBy('student', before, after)).toEqual([
      { type: 'submitted', mission: 1, by: 'student' },
      { type: 'submitted', mission: 0, by: 'student' },
    ]);
    expect(changesBy('student', after, after)).toEqual([]);
  });

  test('the student learns of new or edited feedback not seen yet', () => {
    const s = sub('2026-01-01T10:00:00Z');
    const before = [state(0, { submission: s }), state(1, { submission: s, feedback: fb('2026-01-02T00:00:00Z') })];
    const after = [
      state(0, { submission: s, feedback: fb('2026-01-03T00:00:00Z') }),
      state(1, { submission: s, feedback: fb('2026-01-04T00:00:00Z') }),
    ];
    expect(changesBy('teacher', before, after)).toEqual([
      { type: 'feedback', mission: 0, by: 'teacher' },
      { type: 'feedback', mission: 1, by: 'teacher' },
    ]);
  });

  test('empty feedback, feedback already seen, and the student’s own changes say nothing', () => {
    const s = sub('2026-01-01T10:00:00Z');
    const before = [state(0, { submission: s }), state(1, { submission: s, feedback: fb('2026-01-02T00:00:00Z') })];
    const after = [
      state(0, { submission: s, feedback: fb('2026-01-03T00:00:00Z', { text: '  ' }) }),
      state(1, { submission: s, feedback: fb('2026-01-05T00:00:00Z', { seenAt: '2026-01-04T00:00:00Z' }) }),
    ];
    expect(changesBy('teacher', before, after)).toEqual([]);
    const sent = [state(0, { submission: sub('2026-01-09T00:00:00Z') })];
    expect(changesBy('teacher', [state(0)], sent)).toEqual([]);
  });
});
