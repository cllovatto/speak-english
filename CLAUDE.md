# Working in this repo

`README.md` covers what the app is, its rules, and its commands. This file adds the
conventions and the local quirks that cost time to rediscover. The conventions follow the
PRS project (`~/git/clayton/prs`).

## Before declaring anything done

```sh
bun run typecheck && bun run lint && bun run test
```

`bun run lint` needs a Bun that has `bun lint`. On 1.4.5 it stops with a message and exits 1,
which is expected until Bun is upgraded. Never put a bare `bun lint` in `package.json`: a Bun
without the linter runs the package's `lint` script instead, so the script calls itself until
the shell runs out of processes. `scripts/lint.ts` guards against that.

## Which tier a test belongs in

Every change comes with tests, at the lowest tier that can prove it: unit, then DOM, then
integration, then e2e. A bug fix starts with a test that fails without the fix.

HappyDOM is preloaded only for `tests/dom`, at `http://localhost/` so `history` and
`location` work. It fires `hashchange` after `history.replaceState`, which browsers don't; a
test that sets an anchor before mounting waits a tick first, or the stray event hides bugs. A component test there renders from properties
with the fakes in `tests/dom/fakes.ts`, and never touches the network or a microphone.

In e2e, every view shares one Chrome and its cookie jar, and cookies are kept per host, not
per port. `open()` clears cookies, and two people take turns in one view by signing out. Don't
open a second view and expect another person in it.

Never send `nativeVirtualKeyCode` with a CDP key event: Chrome also handles the key itself,
and Esc then marks the headless page hidden, which stops `requestAnimationFrame`. Use `press()`
in `tests/e2e/webview.ts`.

`settle()` waits until no fetch is in flight and no finite animation is running. Infinite
loops (the scenes, the header) are ignored. It is the wrong tool when the thing under test is
the in-flight state; read the page right after the action instead, as
`tests/e2e/transitions.test.ts` does.

## Conventions

- **No literal UI text in a component.** Add it to `src/shared/strings.ts`.
  `tests/unit/strings.test.ts` fails on a literal in an `html` template.
- **No colour in a component.** The palette is custom properties on `:root` in
  `public/index.html`, light and dark. Components read `var(--c-*)`, and scenes read their own
  `--scene-*`, which are derived from those.
- **Motion** uses the two curves and the durations in `src/client/theme.ts`. Anything Lit
  inserts gets `.enter`, and anything that folds uses `.collapse`. Padding goes on a box inside
  the folding row's child, never on the child itself, or the fold stays open by that much.
  When a template swaps between two states of the same shape, wrap it in `keyed()`, or Lit
  reuses the DOM and nothing animates.
- **Don't name a component property `role`.** It is the element's ARIA role. The viewer is
  `viewer`.
- **Missions are content, keyed by index.** Never insert or remove one in the middle once
  anything was recorded against later ones. `SCENES` in `src/client/scenes.ts` follows the
  same order.
- **Migrations are checksummed.** Add a new file; never edit an applied one.
- **Upserts are `ON CONFLICT … DO UPDATE`.** `INSERT OR REPLACE` deletes first, and deleting a
  submission cascades to its feedback.
- **No comments in code.** Not in TypeScript, CSS, HTML, SQL, shell, TOML, YAML or Docker
  files; only a script's `#!` line stays. Make the code say it through names and small
  functions, and put anything a reader still needs in `README.md` or here.
- **tsconfig is strict**, with `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`,
  `verbatimModuleSyntax` and `noUnused*`.

Don't commit or push unless asked.
