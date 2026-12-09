import { MISSION_COUNT, PER_WEEK, WEEK_COUNT } from './missions.ts';
import type { LiveEvent, MissionState, Role } from './wire.ts';

export type Status = 'locked' | 'open' | 'sent' | 'reviewed';

type Sent = Pick<MissionState, 'submission'>;

const isSent = (m: Sent | undefined): boolean => m?.submission != null;

export function isUnlocked(mission: number, missions: readonly Sent[]): boolean {
  return mission === 0 || isSent(missions[mission - 1]);
}

export const hasFeedback = (m: Pick<MissionState, 'feedback'>): boolean =>
  m.feedback != null && (m.feedback.text.trim() !== '' || m.feedback.audio != null);

export function statusOf(mission: number, missions: readonly MissionState[]): Status {
  const m = missions[mission];
  if (!m || !isUnlocked(mission, missions)) return 'locked';
  if (!isSent(m)) return 'open';
  return hasFeedback(m) ? 'reviewed' : 'sent';
}

export const canRecord = (mission: number, missions: readonly MissionState[]): boolean => {
  const status = statusOf(mission, missions);
  return status === 'open' || status === 'sent';
};

export function currentMission(missions: readonly Sent[]): number | null {
  for (let i = 0; i < MISSION_COUNT; i++) if (!isSent(missions[i])) return i;
  return null;
}

export const sentCount = (missions: readonly Sent[]): number => missions.filter(isSent).length;

export function weekCounts(missions: readonly Sent[]): number[] {
  const counts = Array.from({ length: WEEK_COUNT }, () => 0);
  missions.forEach((m, i) => {
    const week = Math.floor(i / PER_WEEK);
    if (isSent(m) && week < WEEK_COUNT) counts[week] = (counts[week] ?? 0) + 1;
  });
  return counts;
}

export const awaitingFeedback = (missions: readonly MissionState[]): number[] =>
  missions.flatMap((m, i) => (isSent(m) && !hasFeedback(m) ? [i] : []));

export const unseenFeedback = (missions: readonly MissionState[]): number[] =>
  missions.flatMap((m, i) => (hasFeedback(m) && m.feedback?.seenAt == null ? [i] : []));

export const percent = (missions: readonly Sent[]): number => Math.round((sentCount(missions) / MISSION_COUNT) * 100);

export function changesBy(other: Role, before: readonly MissionState[], after: readonly MissionState[]): LiveEvent[] {
  const found: { at: string; event: LiveEvent }[] = [];
  after.forEach((m, mission) => {
    const old = before[mission];
    if (other === 'student') {
      const sent = m.submission?.sentAt;
      if (sent && sent !== old?.submission?.sentAt)
        found.push({ at: sent, event: { type: 'submitted', mission, by: other } });
      return;
    }
    const f = m.feedback;
    if (f && hasFeedback(m) && f.seenAt === null && f.updatedAt !== old?.feedback?.updatedAt) {
      found.push({ at: f.updatedAt, event: { type: 'feedback', mission, by: other } });
    }
  });
  return found.sort((a, b) => a.at.localeCompare(b.at)).map((f) => f.event);
}
