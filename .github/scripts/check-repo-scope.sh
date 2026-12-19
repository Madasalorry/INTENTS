#!/usr/bin/env bash
# Fails CI if any tracked file lives outside the project's known top-level scope.
#
# Why: 2026-12 incident — 8 commits landed directly on main with no PR (HANDOFF.md, an
# audio-assets/ tree of unrelated voice-cloning scripts, a stray AGENT.md edit). None of it
# was INTENTS work ("All live work is in app/", CLAUDE.md), and nothing caught it before
# it sat on main for over two weeks. This is a deterministic backstop: not "did the diff
# touch something odd", but "does the whole tree still match the allowed shape" — so it
# catches a stray file regardless of how or when it was added.
set -euo pipefail

ALLOWED_DIRS=(app archive .github .claude scripts)
ALLOWED_FILES=(
  .gitignore
  .gitattributes
  .mcp.json
  CLAUDE.md
  README.md
  INTENTS_DEMO_IMPLEMENTATION_BRIEF.md
  PARKED_SESSIONS_TRIAGE.md
)

violations=()
while IFS= read -r f; do
  if [[ "$f" == */* ]]; then
    top="${f%%/*}"
    allowed=false
    for d in "${ALLOWED_DIRS[@]}"; do
      [ "$top" = "$d" ] && allowed=true && break
    done
  else
    allowed=false
    for a in "${ALLOWED_FILES[@]}"; do
      [ "$f" = "$a" ] && allowed=true && break
    done
  fi
  $allowed || violations+=("$f")
done < <(git ls-files)

if [ ${#violations[@]} -gt 0 ]; then
  echo "::error::Tracked files outside the allowed top-level scope:"
  printf '  %s\n' "${violations[@]}"
  echo
  echo "All live work belongs in app/ (see CLAUDE.md). If a new top-level path is genuinely"
  echo "needed, add it to ALLOWED_DIRS/ALLOWED_FILES in .github/scripts/check-repo-scope.sh"
  echo "and say why in the PR description."
  exit 1
fi

echo "Repo-scope check passed: every tracked file is inside the allowed top-level paths."
