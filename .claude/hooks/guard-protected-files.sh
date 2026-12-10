#!/usr/bin/env bash
# PreToolUse hook: block hand edits to files that must be generated or kept secret,
# whether by Edit/Write or by a Bash command that writes them.
#
#   .env / .env.*         secrets (templates like .env.example are allowed)
#   bun.lock              regenerate with `bun install`
#   */migrations/*.sql,   generate with `bun db:generate` from the drizzle schema
#   */migrations/meta/*
#   .claude/settings*.json,  an agent's own permissions and hooks: the user changes them
#   .claude/hooks/*,
#   the guard's scripts
#
# The rules live in scripts/protected-paths.ts, the command reading in
# scripts/shell-writes.ts. Exit 2 blocks the tool call and shows stderr to Claude.

exec bun "$(dirname "$0")/../../scripts/guard-protected-files.ts"
