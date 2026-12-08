import { describe, expect, test } from 'bun:test';

import { EASE_IN_OUT, EASE_OUT } from '../../src/client/theme.ts';
import { templates } from './source.ts';

const sheets = await templates('css');

const offences = (pattern: RegExp): string[] =>
  sheets.flatMap(({ file, text }) => [...text.matchAll(pattern)].map((m) => `${file}: ${m[0].trim()}`));

function enclosingHeaders(css: string, at: number): string[] {
  const headers: string[] = [];
  let depth = 0;
  for (let k = at - 1; k >= 0; k--) {
    if (css[k] === '}') depth++;
    else if (css[k] === '{') {
      if (depth === 0) headers.push(css.slice(css.lastIndexOf('\n', k) + 1, k));
      else depth--;
    }
  }
  return headers;
}

describe('the client motion rules', () => {
  test('it found the stylesheets', () => {
    expect(sheets.length).toBeGreaterThanOrEqual(8);
  });

  test('no transition animates every property', () => {
    expect(offences(/transition(-property)?:\s*all\b[^;]*/g)).toEqual([]);
  });

  test('nothing eases in', () => {
    expect(offences(/\bease-in\b(?!-out)[^;]*/g)).toEqual([]);
  });

  test('nothing scales from zero', () => {
    expect(offences(/scale[XY]?\(\s*0(\.0+)?\s*\)/g)).toEqual([]);
  });

  test('every curve is one of the two in theme.ts', () => {
    expect(offences(/cubic-bezier\([^)]*\)/g)).toEqual([]);
    expect(EASE_OUT).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
    expect(EASE_IN_OUT).toBe('cubic-bezier(0.77, 0, 0.175, 1)');
  });

  test('every easing variable used is one the theme defines', () => {
    const used = new Set(offences(/var\(--ease[a-z-]*\)/g).map((o) => o.split(': ')[1]));
    expect([...used].sort()).toEqual(['var(--ease-in-out)', 'var(--ease-out)']);
  });

  test('every duration variable used is one the theme defines', () => {
    const used = new Set(offences(/var\(--dur[a-z-]*\)/g).map((o) => o.split(': ')[1]));
    for (const v of used) expect(['var(--dur-fast)', 'var(--dur-base)', 'var(--dur-slow)']).toContain(v!);
  });

  test('every hover style is for a device that can hover', () => {
    const ungated = sheets.flatMap(({ file, text }) =>
      [...text.matchAll(/:hover/g)]
        .filter((m) => !enclosingHeaders(text, m.index).some((h) => h.includes('(hover: hover)')))
        .map((m) => `${file}: ${text.slice(text.lastIndexOf('\n', m.index) + 1, text.indexOf('\n', m.index)).trim()}`),
    );
    expect(ungated).toEqual([]);
  });

  test('transitions stay under 300ms, except the progress fill', () => {
    const slow = offences(/transition[^;]*?\b(\d{3,})ms[^;]*/g).filter((o) => {
      const ms = Number(/(\d{3,})ms/.exec(o)?.[1]);
      return ms >= 300 && !o.includes('600ms var(--ease-out)');
    });
    expect(slow).toEqual([]);
  });

  test('buttons press to 0.97', () => {
    expect(offences(/button:active[^{]*\{[^}]*scale\(0\.97\)/g).length).toBeGreaterThan(0);
  });

  test('the shared styles make motion instant for anyone who asked for less', () => {
    expect(offences(/@media \(prefers-reduced-motion: reduce\)/g).some((o) => o.startsWith('theme.ts'))).toBe(true);
  });
});
