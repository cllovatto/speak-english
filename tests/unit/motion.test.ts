/**
 * The motion rules the client's styles keep, from Emil Kowalski's design-engineering
 * skills (github.com/emilkowalski/skills), checked on the source so they cannot drift.
 *
 * Unit tier: these are rules about the stylesheets' text, which needs neither a DOM nor a
 * browser. Whether an animation feels right is not checkable here; that none of the
 * mistakes those rules name comes back is. That transitions actually run on each change
 * is checked in a real browser, in tests/e2e/transitions.test.ts.
 */

import { describe, expect, test } from 'bun:test';

import { EASE_IN_OUT, EASE_OUT } from '../../src/client/theme.ts';
import { templates } from './source.ts';

const sheets = await templates('css');

const offences = (pattern: RegExp): string[] =>
  sheets.flatMap(({ file, text }) => [...text.matchAll(pattern)].map((m) => `${file}: ${m[0].trim()}`));

/** The header of every block enclosing `at`, innermost first. */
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

  /* `all` animates whatever else changes alongside, layout included, off the compositor. */
  test('no transition animates every property', () => {
    expect(offences(/transition(-property)?:\s*all\b[^;]*/g)).toEqual([]);
  });

  /* It starts slow, at the moment the eye is on the element, so the interface feels late. */
  test('nothing eases in', () => {
    expect(offences(/\bease-in\b(?!-out)[^;]*/g)).toEqual([]);
  });

  /* Nothing in the world appears from nothing; an entrance starts from 0.9 or more. */
  test('nothing scales from zero', () => {
    expect(offences(/scale[XY]?\(\s*0(\.0+)?\s*\)/g)).toEqual([]);
  });

  /* One source for the curves: a hand-typed one beside them is the drift this prevents. */
  test('every curve is one of the two in theme.ts', () => {
    expect(offences(/cubic-bezier\([^)]*\)/g)).toEqual([]);
    expect(EASE_OUT).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
    expect(EASE_IN_OUT).toBe('cubic-bezier(0.77, 0, 0.175, 1)');
  });

  /* An undefined custom property in a timing function voids the whole declaration, silently. */
  test('every easing variable used is one the theme defines', () => {
    const used = new Set(offences(/var\(--ease[a-z-]*\)/g).map((o) => o.split(': ')[1]));
    expect([...used].sort()).toEqual(['var(--ease-in-out)', 'var(--ease-out)']);
  });

  test('every duration variable used is one the theme defines', () => {
    const used = new Set(offences(/var\(--dur[a-z-]*\)/g).map((o) => o.split(': ')[1]));
    for (const v of used) expect(['var(--dur-fast)', 'var(--dur-base)', 'var(--dur-slow)']).toContain(v!);
  });

  /* A touch screen has no hover: it applies :hover on tap and leaves it there. */
  test('every hover style is for a device that can hover', () => {
    const ungated = sheets.flatMap(({ file, text }) =>
      [...text.matchAll(/:hover/g)]
        .filter((m) => !enclosingHeaders(text, m.index).some((h) => h.includes('(hover: hover)')))
        .map((m) => `${file}: ${text.slice(text.lastIndexOf('\n', m.index) + 1, text.indexOf('\n', m.index)).trim()}`),
    );
    expect(ungated).toEqual([]);
  });

  /* Interface motion stays under 300ms; only the decorative loops and the one-off
     celebrations (the unlock, the header's entrance, the progress fill) run longer. */
  test('transitions stay under 300ms, except the progress fill', () => {
    const slow = offences(/transition[^;]*?\b(\d{3,})ms[^;]*/g).filter((o) => {
      const ms = Number(/(\d{3,})ms/.exec(o)?.[1]);
      return ms >= 300 && !o.includes('600ms var(--ease-out)');
    });
    expect(slow).toEqual([]);
  });

  /* An animated button the student presses answers the press. */
  test('buttons press to 0.97', () => {
    expect(offences(/button:active[^{]*\{[^}]*scale\(0\.97\)/g).length).toBeGreaterThan(0);
  });

  test('the shared styles make motion instant for anyone who asked for less', () => {
    expect(offences(/@media \(prefers-reduced-motion: reduce\)/g).some((o) => o.startsWith('theme.ts'))).toBe(true);
  });
});
