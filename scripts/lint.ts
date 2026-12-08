/**
 * `bun run lint`: Bun's linter, then Bun's formatter in check mode.
 *
 * Not `bun lint` straight from package.json. A Bun without the linter does not refuse
 * `bun lint`: it runs the package's `lint` script instead, which called `bun lint`, which
 * ran the script… until the shell ran out of processes. So the linter is started with a
 * marker in its environment, and this script, finding the marker, knows it was reached
 * through that fallback and stops with a message instead of recursing.
 */

const NESTED = 'SPEAK_ENGLISH_LINT_NESTED';
const NO_LINTER = 3;

if (Bun.env[NESTED]) {
  /* Reached as the `lint` script from inside `bun lint`: this Bun has no linter. */
  process.exit(NO_LINTER);
}

const run = (cmd: string[]): number =>
  Bun.spawnSync(cmd, { stdout: 'inherit', stderr: 'inherit', env: { ...Bun.env, [NESTED]: '1' } }).exitCode;

const lint = run(['bun', 'lint', '--no-script', '--max-warnings', '0']);
if (lint === NO_LINTER) {
  console.error(
    `bun ${Bun.version} has no linter (\`bun lint\`, bun.sh/docs/lint). Run \`bun upgrade\`, then lint again.`,
  );
  process.exit(1);
}

const fmt = run(['bun', 'fmt', '--check', '--no-script']);
process.exit(lint || fmt);
