#!/usr/bin/env bash
# Up-to-date check before QA, a commit or a merge (CLAUDE.md "Before any commit, PR or merge").
# Read-only: fetches, then reports the local branch, latest main, open PRs and CI on main's head.
# Needs git and a signed-in gh. Usage (from anywhere in the repo): bash app/scripts/status.sh
set -euo pipefail
REPO="${REPO:-Madasalorry/INTENTS}"
cd "$(git rev-parse --show-toplevel)"

git fetch -q origin
echo "== Local branch"
git status -sb | head -1
dirty=$(git status --porcelain | wc -l)
[ "$dirty" -gt 0 ] && echo "   $dirty uncommitted file(s)"
behind=$(git rev-list --count HEAD..origin/main)
echo "   $behind commit(s) on main not in this branch"

echo "== Latest main"
git log --oneline -5 origin/main

echo "== Open PRs"
# REST, not `gh pr list` (GraphQL is blocked in Claude Code cloud sessions).
prs=$(gh api "repos/$REPO/pulls?state=open" --jq '.[] | "   #\(.number) \(.title) [\(.head.ref)]"')
echo "${prs:-   none}"

echo "== CI on main ($(git rev-parse --short origin/main))"
gh api "repos/$REPO/commits/$(git rev-parse origin/main)/check-runs" \
  --jq '.check_runs[] | "   \(.name): \(.status) \(.conclusion // "")"'
