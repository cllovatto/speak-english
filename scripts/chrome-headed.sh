#!/bin/bash
#
# Launch Chrome with a visible window for `bun run test:e2e:headed`, after PRS's.
#
# `Bun.WebView` refuses `headless: false`, but honours BUN_CHROME_PATH, and the only thing
# between a headless run and a watchable one is the `--headless` flag Bun appends. This
# drops the flag and execs the real browser. `exec` matters: Bun drives the browser over
# --remote-debugging-pipe, inherited file descriptors that a child process would lose.

set -euo pipefail

CHROME="${CHROME_BIN:-}"
if [[ -z $CHROME ]]; then
  for candidate in \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Chromium.app/Contents/MacOS/Chromium" \
    "$(command -v google-chrome || true)" \
    "$(command -v chromium || true)"; do
    if [[ -n $candidate && -x $candidate ]]; then
      CHROME="$candidate"
      break
    fi
  done
fi

if [[ -z $CHROME ]]; then
  echo "chrome-headed: no Chrome found; set CHROME_BIN" >&2
  exit 1
fi

args=()
for arg in "$@"; do
  case "$arg" in
    --headless*) ;;
    *) args+=("$arg") ;;
  esac
done

# macOS stops drawing a page whose window is covered, which stalls the animations settle() waits on.
args+=(--disable-features=MacWebContentsOcclusion)

exec "$CHROME" "${args[@]}"
