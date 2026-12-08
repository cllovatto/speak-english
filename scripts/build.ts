/**
 * Client build: the page's bundle, to dist/app.js.
 *
 * Lit and every component in one file, so the phone waits on one request. Minified in
 * production; with a linked source map otherwise.
 *
 * `bun scripts/build.ts <outdir>` builds elsewhere, which is how the e2e tier gets a
 * bundle of its own without racing a dev server for dist/.
 */

import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const outdir = resolve(process.argv[2] ?? resolve(ROOT, 'dist'));
const production = Bun.env['NODE_ENV'] === 'production';

/* A production build writes no map, and a stale one from a development build would still be served. */
rmSync(resolve(outdir, 'app.js.map'), { force: true });

const result = await Bun.build({
  entrypoints: [resolve(ROOT, 'src/client/main.ts')],
  outdir,
  target: 'browser',
  format: 'esm',
  minify: production,
  sourcemap: production ? 'none' : 'linked',
  naming: { entry: 'app.js' },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  throw new Error('client build failed');
}

const bytes = result.outputs.filter((o) => o.kind === 'entry-point').reduce((n, o) => n + o.size, 0);
console.info(`built ${outdir}/app.js — ${(bytes / 1024).toFixed(1)} kB${production ? ' (minified)' : ''}`);
