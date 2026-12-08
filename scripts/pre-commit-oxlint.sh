#!/usr/bin/env bash
# lefthook pre-commit: oxlint --fix on the staged files. A lint error blocks the commit only
# when an agent makes it (Claude Code sets CLAUDECODE=1 in its shells); for a person it
# warns and lets the commit through, as before.

bunx oxlint --fix --no-error-on-unmatched-pattern --report-unused-disable-directives-severity=error "$@"
status=$?

if [ "$status" -ne 0 ] && [ -n "${CLAUDECODE:-}" ]; then
  echo "pre-commit: oxlint failed on the staged files above. Agents may not commit past lint errors." >&2
  exit "$status"
fi

exit 0
