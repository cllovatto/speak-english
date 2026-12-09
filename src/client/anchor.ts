import { MISSION_COUNT } from '../shared/missions.ts';

const ANCHOR = /^#mission-(\d{1,3})$/;

export const missionHash = (mission: number): string => `#mission-${mission + 1}`;

export function missionFromHash(hash: string): number | null {
  const match = ANCHOR.exec(hash);
  if (!match) return null;
  const mission = Number(match[1]) - 1;
  return mission >= 0 && mission < MISSION_COUNT ? mission : null;
}

export const withoutHash = (where: Pick<Location, 'pathname' | 'search'>): string => `${where.pathname}${where.search}`;
