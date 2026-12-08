#!/usr/bin/env bash
# Stop hook: full monorepo quality gate at the end of every turn.
#
# 1. `bun fix`        — apply mechanical fixes (oxlint --fix + oxfmt --write), and
#                       report every file it changed.
# 2. `bun lint`       — oxlint, including the vendored anti-slop plugins.
# 3. `bun format`     — oxfmt --check.
# 4. `bun check-types`— tsc across all packages (turbo-cached).
# 5. `bun run test`   — vitest + server bun integration tests (turbo-cached).
# 6. `bun doctor`     — react-doctor; warnings block too.
# 7. `bun knip`       — unused files, exports, and dependencies.
# 8. `bun sherif`     — package.json hygiene (catalog drift, misplaced deps).
# 9. Source-only checks: `check:exports`, `check:claude-md`, `check:route-parity`.
#
# Every check runs even if an earlier one fails, so one turn surfaces every
# problem. On any failure the output goes to stderr and the hook exits 2,
# which blocks Stop and hands the errors back to Claude to fix.
#
# Turns that change nothing (questions, reviews) are skipped: after a green
# run the hook stores a fingerprint of HEAD + the working tree, and exits
# early while that fingerprint still matches.

#
# The tree it gates is the one the session works in: the hook input's `cwd`
# (a `work-issue` worktree, say), resolved to its git top level. Without a
# `cwd` it falls back to the project dir.

set -u

input=$(cat)
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
dir="${cwd:-${CLAUDE_PROJECT_DIR:-$(pwd)}}"

root=$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0

stamp_file="$(git rev-parse --git-path claude-quality-stamp 2>/dev/null)" || stamp_file=""

fingerprint() {
  {
    git rev-parse HEAD
    git status --porcelain=v1 --untracked-files=all
    git diff HEAD
    git ls-files --others --exclude-standard -z | xargs -0 shasum 2>/dev/null
  } | shasum | cut -d' ' -f1
}

if [ -n "$stamp_file" ] && [ -f "$stamp_file" ] && [ "$(cat "$stamp_file")" = "$(fingerprint)" ]; then
  exit 0
fi

# Every dirty or untracked file with its content hash: what `bun fix` changed is what differs
# between the two snapshots (including a file it touched that was clean before).
dirty_files() {
  {
    git diff --name-only HEAD
    git ls-files --others --exclude-standard
  } | sort -u | while IFS= read -r file; do
    printf '%s %s\n' "$(git hash-object -- "$file" 2>/dev/null || echo gone)" "$file"
  done
}

before=$(dirty_files)
bun fix >/dev/null 2>&1
after=$(dirty_files)

fixed=$(comm -3 <(printf '%s\n' "$before" | sort) <(printf '%s\n' "$after" | sort) |
  sed -E 's/^[[:space:]]*[^ ]+ //' | sort -u | sed '/^$/d')

fixed_note=""
if [ -n "$fixed" ]; then
  fixed_note="bun fix changed these files (they are part of this turn's diff):"$'\n'"$(printf '%s\n' "$fixed" | sed 's/^/  /')"
fi

failed=0
report=""

run_check() {
  local name=$1 lines=$2
  shift 2
  local out
  if ! out=$("$@" 2>&1); then
    failed=1
    report+=$'\n'"=== ${name} failed ==="$'\n'"$(echo "$out" | tail -"$lines")"$'\n'
  fi
}

run_check "bun lint (oxlint + anti-slop)" 60 bun lint
run_check "bun format (oxfmt --check)" 30 bun format
run_check "bun check-types" 60 bun check-types
run_check "bun run test" 80 bun run test
run_check "bun doctor (react-doctor)" 60 bun doctor
run_check "bun knip (unused code + deps)" 60 bun run knip
run_check "bun sherif (package.json hygiene)" 40 bun run sherif
run_check "bun check:exports" 30 bun check:exports
run_check "bun check:claude-md (layout listings, doc references)" 30 bun check:claude-md
run_check "bun check:route-parity" 30 bun check:route-parity

if [ $failed -ne 0 ]; then
  [ -n "$fixed_note" ] && echo "$fixed_note" >&2
  echo "Quality gate failed — fix these before finishing:$report" >&2
  [ -n "$stamp_file" ] && rm -f "$stamp_file"
  exit 2
fi

[ -n "$stamp_file" ] && fingerprint >"$stamp_file"
# Plain stdout from a Stop hook reaches nobody on exit 0: tell the user through JSON
# `systemMessage`. (A failing run already hands the list to Claude on stderr.)
[ -n "$fixed_note" ] && jq -n --arg m "$fixed_note" '{systemMessage: $m}'
exit 0
