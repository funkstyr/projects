#!/usr/bin/env bash
# PostToolUse hook on Edit / Write / MultiEdit: lint, format-check and typecheck the file
# just edited, so a mistake shows in the same tool result. Code files only; generated files
# are skipped. The logic lives in scripts/check-edited-file.ts. Exit 2 shows the errors to
# Claude (the edit itself has already happened).

exec bun "$(dirname "$0")/../../scripts/check-edited-file.ts"
