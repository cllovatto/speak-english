import { describe, expect, test } from 'bun:test';

import { missionFromHash, missionHash, withoutHash } from '../../src/client/anchor.ts';
import { MISSION_COUNT } from '../../src/shared/missions.ts';

describe('mission anchors', () => {
  test('count from 1, like the cards', () => {
    expect(missionHash(0)).toBe('#mission-1');
    expect(missionHash(MISSION_COUNT - 1)).toBe(`#mission-${MISSION_COUNT}`);
  });

  test('read back every mission', () => {
    for (let i = 0; i < MISSION_COUNT; i++) expect(missionFromHash(missionHash(i))).toBe(i);
    expect(missionFromHash('#mission-07')).toBe(6);
  });

  test('ignore anything that is not a mission', () => {
    for (const hash of [
      '',
      '#',
      '#mission-0',
      `#mission-${MISSION_COUNT + 1}`,
      '#mission-x',
      '#week-1',
      '#mission-1a',
    ]) {
      expect(missionFromHash(hash)).toBeNull();
    }
  });

  test('a URL without its anchor keeps the path and query', () => {
    expect(withoutHash({ pathname: '/', search: '?a=1' })).toBe('/?a=1');
    expect(withoutHash({ pathname: '/x', search: '' })).toBe('/x');
  });
});
