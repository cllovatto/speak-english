/**
 * The mission content. Unit tier: it is a constant, read without a DOM or a database.
 */

import { describe, expect, test } from 'bun:test';

import {
  MISSIONS,
  MISSION_COUNT,
  PER_WEEK,
  WEEK_COUNT,
  isMissionIndex,
  missionLabel,
  weekOf,
} from '../../src/shared/missions.ts';

describe('the missions', () => {
  test('are the 40 of the original page, over 8 weeks of 5', () => {
    expect(MISSION_COUNT).toBe(40);
    expect(PER_WEEK).toBe(5);
    expect(WEEK_COUNT).toBe(8);
    expect(MISSIONS[0]?.title).toBe('My favorite video game');
    expect(MISSIONS[39]?.title).toBe('My top three video games');
  });

  test('each has a title and four guiding questions', () => {
    for (const m of MISSIONS) {
      expect(m.title.trim()).not.toBe('');
      expect(m.questions).toHaveLength(4);
      for (const q of m.questions) expect(q.trim()).not.toBe('');
    }
  });

  test('titles are unique, so a mission can be told apart by its name', () => {
    expect(new Set(MISSIONS.map((m) => m.title)).size).toBe(MISSION_COUNT);
  });

  test('only the first three carry a model paragraph', () => {
    expect(MISSIONS.flatMap((m, i) => (m.model ? [i] : []))).toEqual([0, 1, 2]);
  });

  test('weeks, labels and index checks', () => {
    expect(weekOf(0)).toBe(0);
    expect(weekOf(4)).toBe(0);
    expect(weekOf(5)).toBe(1);
    expect(weekOf(39)).toBe(7);
    expect(missionLabel(0)).toBe('01');
    expect(missionLabel(39)).toBe('40');
    expect(isMissionIndex(0)).toBe(true);
    expect(isMissionIndex(39)).toBe(true);
    for (const bad of [-1, 40, 1.5, Number.NaN, '1', null]) expect(isMissionIndex(bad)).toBe(false);
  });
});
