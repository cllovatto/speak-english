#!/bin/bash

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

args+=(--disable-features=MacWebContentsOcclusion)

exec "$CHROME" "${args[@]}"
