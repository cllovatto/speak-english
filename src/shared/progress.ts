/**
 * The unlock rule and what follows from it, as pure functions the server and the page
 * both run: the server to refuse work on a locked mission, the page to draw it locked.
 *
 * The rule: mission 1 is always open, and mission N+1 opens once mission N's audio has
 * been sent to the teacher. Feedback does not gate anything; the teacher can be a day
 * behind without holding the student up.
 */

import { MISSION_COUNT, PER_WEEK, WEEK_COUNT } from './missions.ts';
import type { MissionState } from './wire.ts';

export type Status = 'locked' | 'open' | 'sent' | 'reviewed';

/** What the rule needs from a mission: whether its audio went out. */
type Sent = Pick<MissionState, 'submission'>;

const isSent = (m: Sent | undefined): boolean => m?.submission != null;

export function isUnlocked(mission: number, missions: readonly Sent[]): boolean {
  return mission === 0 || isSent(missions[mission - 1]);
}

/**
 * Feedback counts when it says something: a teacher who saved an empty comment and no
 * audio has not reviewed the mission, and must not freeze the student's recording.
 */
export const hasFeedback = (m: Pick<MissionState, 'feedback'>): boolean =>
  m.feedback != null && (m.feedback.text.trim() !== '' || m.feedback.audio != null);

export function statusOf(mission: number, missions: readonly MissionState[]): Status {
  const m = missions[mission];
  if (!m || !isUnlocked(mission, missions)) return 'locked';
  if (!isSent(m)) return 'open';
  return hasFeedback(m) ? 'reviewed' : 'sent';
}

/** The student may (re)record a mission that is unlocked and not yet reviewed. */
export const canRecord = (mission: number, missions: readonly MissionState[]): boolean => {
  const status = statusOf(mission, missions);
  return status === 'open' || status === 'sent';
};

/** The first mission still waiting for audio, or null once all of them have it. */
export function currentMission(missions: readonly Sent[]): number | null {
  for (let i = 0; i < MISSION_COUNT; i++) if (!isSent(missions[i])) return i;
  return null;
}

export const sentCount = (missions: readonly Sent[]): number => missions.filter(isSent).length;

/** Sent missions per week, in week order. */
export function weekCounts(missions: readonly Sent[]): number[] {
  const counts = Array.from({ length: WEEK_COUNT }, () => 0);
  missions.forEach((m, i) => {
    const week = Math.floor(i / PER_WEEK);
    if (isSent(m) && week < WEEK_COUNT) counts[week] = (counts[week] ?? 0) + 1;
  });
  return counts;
}

/** Sent, not reviewed: what the teacher has to do next. */
export const awaitingFeedback = (missions: readonly MissionState[]): number[] =>
  missions.flatMap((m, i) => (isSent(m) && !hasFeedback(m) ? [i] : []));

/** Feedback the student has not opened yet. */
export const unseenFeedback = (missions: readonly MissionState[]): number[] =>
  missions.flatMap((m, i) => (hasFeedback(m) && m.feedback?.seenAt == null ? [i] : []));

/** Whole percentage of missions sent, for the header. */
export const percent = (missions: readonly Sent[]): number => Math.round((sentCount(missions) / MISSION_COUNT) * 100);
