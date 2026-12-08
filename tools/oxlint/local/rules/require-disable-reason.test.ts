import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PLUGIN = join(import.meta.dir, "../index.ts");

// The repo's pinned oxlint, not whatever `bunx` would fetch.
const OXLINT = join(import.meta.dir, "../../../../node_modules/.bin/oxlint");
const dir = mkdtempSync(join(tmpdir(), "require-disable-reason-"));

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

test("oxlint reports a disable comment without a reason, and not one with", () => {
  writeFileSync(
    join(dir, ".oxlintrc.json"),
    JSON.stringify({
      jsPlugins: [{ name: "local", specifier: PLUGIN }],
      categories: { correctness: "off" },
      rules: { "local/require-disable-reason": "error" },
    }),
  );
  writeFileSync(
    join(dir, "a.ts"),
    [
      "// oxlint-disable-next-line no-console",
      "console.log(1);",
      "// oxlint-disable-next-line no-console -- a CLI's output",
      "console.log(2);",
      "",
    ].join("\n"),
  );

  const proc = Bun.spawnSync([OXLINT, "-c", ".oxlintrc.json", "a.ts"], { cwd: dir });
  const out = proc.stdout.toString();

  expect(proc.exitCode).toBe(1);
  expect(out).toContain("local(require-disable-reason)");
  expect(out.match(/require-disable-reason\)/g)?.length).toBe(1);
  expect(out).toContain("a.ts:1:");
});
