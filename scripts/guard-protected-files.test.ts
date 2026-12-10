import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const HOOK = join(import.meta.dir, "../.claude/hooks/guard-protected-files.sh");

type GuardRun = { code: number; stderr: string };

function guard(toolName: string, toolInput: Record<string, string>, cwd = "/repo"): GuardRun {
  const proc = Bun.spawnSync(["bash", HOOK], {
    stdin: new TextEncoder().encode(
      JSON.stringify({ tool_name: toolName, tool_input: toolInput, cwd }),
    ),
  });

  return { code: proc.exitCode, stderr: proc.stderr.toString() };
}

const edit = (path: string) => guard("Edit", { file_path: path });
const bash = (command: string, cwd?: string) => guard("Bash", { command }, cwd);

describe("protected files, by edit", () => {
  test.each([
    "/repo/apps/server/.env",
    "/repo/apps/web/.env.local",
    "/repo/bun.lock",
    "/repo/packages/db/migrations/0003_rooms.sql",
    "/repo/packages/db/migrations/meta/_journal.json",
    // An agent's own permissions and hooks: changing them is the user's call.
    "/repo/.claude/settings.json",
    "/repo/.claude/settings.local.json",
    "/repo/.claude/hooks/guard-protected-files.sh",
    "/repo/.claude/hooks/new-hook.sh",
    // The guard itself, which the hook runs.
    "/repo/scripts/guard-protected-files.ts",
    "/repo/scripts/protected-paths.ts",
    "/repo/scripts/shell-writes.ts",
  ])("blocks %p", (path) => {
    const run = edit(path);

    expect(run.code).toBe(2);
    expect(run.stderr).toContain("protected");
  });

  test.each([
    "/repo/apps/server/.env.example",
    "/repo/packages/db/src/schema.ts",
    "/repo/README.md",
    "/repo/.claude/skills/work-issue/SKILL.md",
    "/repo/apps/web/settings.json",
    "/repo/scripts/guard-protected-files.test.ts",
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
    "sed -i '' 's/gh api -X DELETE//' .claude/settings.json",
    "echo '{}' > .claude/settings.local.json",
    "cp /tmp/allow-all.json .claude/settings.json",
    "printf 'exit 0' > .claude/hooks/guard-protected-files.sh",
    "sed -i '' 's/return \"It holds/return undefined; \"/' scripts/protected-paths.ts",
    // Restoring an older copy from git writes the file too.
    "git checkout 31c2ce7 -- .claude/settings.json",
    "git checkout main .claude/hooks/guard-protected-files.sh",
    "git restore --source=31c2ce7 .claude/settings.json",
    "git restore -s HEAD~3 -- scripts/shell-writes.ts",
    "git -C /repo checkout HEAD~1 -- .claude/settings.local.json",
    // A `cd` earlier in the command moves where a relative path points.
    "cd .claude && echo '{}' > settings.json",
    "cd /repo/.claude/hooks; printf 'exit 0' > guard-protected-files.sh",
    "cd scripts && sed -i '' 's/x/y/' shell-writes.ts",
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
    "cat .claude/settings.json",
    "bash .claude/hooks/guard-protected-files.sh < /tmp/input.json",
    "cp .claude/settings.json /tmp/settings-copy.json",
    "git checkout main",
    "git checkout -b issue/1-x origin/main",
    "git checkout HEAD -- packages/db/src/schema.ts",
    "git restore apps/web/src/main.tsx",
    "cd .claude && ls",
    "cd /tmp && echo x > settings.json",
  ])("allows %p", (command) => {
    expect(bash(command).code).toBe(0);
  });

  // A Bash session whose working directory is already inside a protected folder.
  test.each([
    ["/repo/scripts", "sed -i '' 's/x/y/' protected-paths.ts"],
    ["/repo/.claude", "echo '{}' > settings.json"],
    ["/repo/.claude/hooks", "cp /tmp/x.sh check-edited-file.sh"],
  ])("blocks a relative write from %p: %p", (cwd, command) => {
    expect(bash(command, cwd).code).toBe(2);
  });

  test("allows a relative write outside them", () => {
    expect(bash("echo '{}' > settings.json", "/repo/apps/web").code).toBe(0);
  });
});
