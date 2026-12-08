import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const HOOK = join(import.meta.dir, "../.claude/hooks/guard-protected-files.sh");

type GuardRun = { code: number; stderr: string };

function guard(toolName: string, toolInput: Record<string, string>): GuardRun {
  const proc = Bun.spawnSync(["bash", HOOK], {
    stdin: new TextEncoder().encode(JSON.stringify({ tool_name: toolName, tool_input: toolInput })),
  });

  return { code: proc.exitCode, stderr: proc.stderr.toString() };
}

const edit = (path: string) => guard("Edit", { file_path: path });
const bash = (command: string) => guard("Bash", { command });

describe("protected files, by edit", () => {
  test.each([
    "/repo/apps/server/.env",
    "/repo/apps/web/.env.local",
    "/repo/bun.lock",
    "/repo/packages/db/migrations/0003_rooms.sql",
    "/repo/packages/db/migrations/meta/_journal.json",
  ])("blocks %p", (path) => {
    const run = edit(path);

    expect(run.code).toBe(2);
    expect(run.stderr).toContain("protected");
  });

  test.each([
    "/repo/apps/server/.env.example",
    "/repo/packages/db/src/schema.ts",
    "/repo/README.md",
  ])("allows %p", (path) => {
    expect(edit(path).code).toBe(0);
  });
});

describe("protected files, by shell command", () => {
  test.each([
    "sed -i '' 's/a/b/' bun.lock",
    "sed -i.bak -e 's/a/b/' ./bun.lock",
    "perl -pi -e 's/a/b/' bun.lock",
    "echo SECRET=1 > apps/server/.env",
    "echo SECRET=1 >>apps/web/.env.local",
    "printf x | tee -a apps/server/.env",
    "cp /tmp/m.sql packages/db/migrations/0004_x.sql",
    "mv bun.lock.new bun.lock",
    "truncate -s 0 bun.lock",
    "bun install && echo x > bun.lock",
  ])("blocks %p", (command) => {
    const run = bash(command);

    expect(run.code).toBe(2);
    expect(run.stderr).toContain("protected");
  });

  test.each([
    "cat bun.lock",
    "git diff bun.lock",
    "grep -n DATABASE apps/server/.env",
    "echo SECRET=1 > apps/server/.env.example",
    "cp apps/server/.env.example /tmp/env-copy",
    "bun install",
    "bun db:generate",
    "ls packages/db/migrations",
  ])("allows %p", (command) => {
    expect(bash(command).code).toBe(0);
  });
});
