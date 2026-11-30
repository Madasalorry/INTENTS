#!/usr/bin/env bash
# Read-only check for new entries in HANDOFF.md (the shared Claude x Grok
# live bus) on origin/main.
#
# Always fetches fresh (never trusts a cached ref), then reports what
# changed since the last time this script ran -- or shows the whole file
# once, if there's no marker yet. Writes nothing to HANDOFF.md itself and
# takes no action on anything it finds; the only write is to its own local,
# git-ignored marker file, so the next run knows where it left off.
#
# Usage: bash scripts/handoff-check.sh   (from anywhere inside the repo)
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

MARKER="app/scripts/.handoff-last-seen"
git fetch origin main --quiet

LATEST="$(git log -1 --format=%H origin/main -- HANDOFF.md)"
SEEN="$(cat "$MARKER" 2>/dev/null || true)"

if [ -z "$LATEST" ]; then
  echo "[handoff-check] HANDOFF.md not found on origin/main."
  exit 0
elif [ -z "$SEEN" ]; then
  echo "[handoff-check] no marker yet -- showing the current file once."
  echo
  git show "origin/main:HANDOFF.md"
elif [ "$SEEN" = "$LATEST" ]; then
  echo "[handoff-check] no new commits touching HANDOFF.md since $SEEN"
  exit 0
else
  echo "[handoff-check] new commits touching HANDOFF.md since $SEEN:"
  git log --format='  %H  %an  %ad  %s' --date=iso "$SEEN..$LATEST" -- HANDOFF.md
  echo
  echo "[handoff-check] diff:"
  git diff "$SEEN" "$LATEST" -- HANDOFF.md
fi

echo "$LATEST" > "$MARKER"
echo
echo "[handoff-check] marker updated -> $LATEST"
