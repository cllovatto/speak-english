/**
 * Words on screen. Unit tier: rules about the source and a constant.
 */

import { describe, expect, test } from 'bun:test';

import { t } from '../../src/shared/strings.ts';
import { templates } from './source.ts';

/** Every string in the strings table, functions called with sample values. */
function allStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return [String((value as (...a: number[]) => unknown)(1, 2, 3))];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(allStrings);
  return [];
}

describe('the interface text', () => {
  /* The brief: progress is in the database now, and the page must not say otherwise. */
  test('nothing says the progress is kept in the browser', async () => {
    const said = allStrings(t).join('\n').toLowerCase();
    for (const phrase of ['neste navegador', 'armazenamento local', 'mesmo arquivo', 'localstorage', 'this browser']) {
      expect(said).not.toContain(phrase);
    }
    const page = (await Bun.file(`${import.meta.dir}/../../public/index.html`).text()).toLowerCase();
    expect(page).not.toContain('navegador');
  });

  /* A literal in a template is a word that a reword in strings.ts would miss. */
  test('no component template holds literal text', async () => {
    const literal = (await templates('html'))
      .map(({ file, text }) => ({
        file,
        words: text
          .replace(/<!--[\s\S]*?-->/g, ' ')
          .replace(/<[^>]*>/g, ' ')
          .replace(/&[a-z]+;/g, ' ')
          .trim(),
      }))
      .filter(({ words }) => /\p{L}/u.test(words))
      .map(({ file, words }) => `${file}: ${words.replace(/\s+/g, ' ').slice(0, 80)}`);
    expect(literal).toEqual([]);
  });

  test('every string is set', () => {
    for (const s of allStrings(t)) expect(s.trim()).not.toBe('');
  });

  test('durations read as m:ss', () => {
    expect(t.seconds(0)).toBe('0:00');
    expect(t.seconds(9_400)).toBe('0:09');
    expect(t.seconds(75_000)).toBe('1:15');
    expect(t.seconds(-5)).toBe('0:00');
  });
});
