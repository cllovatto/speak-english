/**
 * The unlock rule and what follows from it. Unit tier: pure functions over plain data;
 * the server enforcing the same rule is covered in tests/integration/api.test.ts.
 */

import { describe, expect, test } from 'bun:test';

import { MISSION_COUNT } from '../../src/shared/missions.ts';
import {
  awaitingFeedback,
  canRecord,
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

/** A full progress where the first `sent` missions have audio, with optional overrides by index. */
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
