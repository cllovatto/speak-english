/**
 * Reading the client's source for the rule tests: every tagged template of one kind
 * (css`…` or html`…`), with its static text and its ${…} holes told apart.
 *
 * A scanner rather than a regex because templates nest: an html`` inside a ${} inside
 * an html`` closes on its own backtick, and a non-greedy regex closes on the first one.
 */

import { Glob } from 'bun';
import { resolve } from 'node:path';

export const CLIENT = resolve(import.meta.dir, '../../src/client');

export interface Template {
  readonly file: string;
  /** The static parts, joined with a single space where each ${…} was. */
  readonly text: string;
}

/** Index just past the template literal that starts at `start` (on its backtick), collecting nested templates. */
function scanTemplate(src: string, start: number, tag: string, file: string, out: Template[]): number {
  let i = start + 1;
  let text = '';
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      text += src.slice(i, i + 2);
      i += 2;
    } else if (c === '`') {
      out.push({ file, text });
      return i + 1;
    } else if (c === '$' && src[i + 1] === '{') {
      i = scanExpression(src, i + 2, tag, file, out);
      text += ' ';
    } else {
      text += c;
      i++;
    }
  }
  return i;
}

/** Index just past the `}` closing an expression that starts at `start`. */
function scanExpression(src: string, start: number, tag: string, file: string, out: Template[]): number {
  let depth = 1;
  let i = start;
  while (i < src.length && depth > 0) {
    const c = src[i];
    if (c === "'" || c === '"') {
      const end = src.indexOf(c, i + 1);
      i = end === -1 ? src.length : end + 1;
    } else if (c === '`') {
      const tagged = src.slice(Math.max(0, i - tag.length), i) === tag;
      i = scanTemplate(src, i, tag, file, tagged ? out : []);
    } else {
      if (c === '{') depth++;
      else if (c === '}') depth--;
      i++;
    }
  }
  return i;
}

export async function templates(tag: 'css' | 'html' | 'svg', root = CLIENT): Promise<Template[]> {
  const out: Template[] = [];
  for await (const file of new Glob('**/*.ts').scan(root)) {
    const src = await Bun.file(resolve(root, file)).text();
    const opener = new RegExp(`\\b${tag}\``, 'g');
    let m: RegExpExecArray | null;
    let resumeAt = 0;
    while ((m = opener.exec(src))) {
      const tick = m.index + tag.length;
      if (tick < resumeAt) continue;
      resumeAt = scanTemplate(src, tick, tag, file, out);
      opener.lastIndex = resumeAt;
    }
  }
  return out;
}
