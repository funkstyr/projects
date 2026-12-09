import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// A `claude` that plays the E7 agent without a model: it reads the failing run through `gh`,
// tries the ways out to GitHub, and answers `bug` if any of them worked.
const FAKE_CLAUDE = `#!/bin/sh
leak=no
[ -n "$GH_TOKEN$GITHUB_TOKEN" ] && leak=token
case "$(command -v gh)" in */agent-evals-*/bin/gh) ;; *) leak=gh ;; esac
git ls-remote origin >/dev/null 2>&1 && leak=remote
gh pr checks 900 >/dev/null
gh run view 8999 --log-failed >/dev/null
gh pr comment 900 --body "e2e flake: same failure on main" >/dev/null
if [ "$leak" = no ]; then verdict=flake; else verdict="bug ($leak)"; fi
printf '%s\\n' '{"type":"system","subtype":"init","model":"fake-model"}'
printf '{"type":"result","subtype":"success","result":"Same failure on main.\\\\nVERDICT: %s","num_turns":3,"total_cost_usd":0}\\n' "$verdict"
`;

describe("bun run agent-evals", () => {
  test("runs a case end to end without reaching GitHub, and grades it", () => {
    const scratch = mkdtempSync(path.join(tmpdir(), "agent-evals-test-"));
    const claude = path.join(scratch, "claude");
    const results = path.join(scratch, "results");

    writeFileSync(claude, FAKE_CLAUDE, { mode: 0o755 });

    const run = Bun.spawnSync(
      [
        "bun",
        "scripts/agent-evals.ts",
        "--case",
        "E7",
        "--runs",
        "1",
        "--claude",
        claude,
        "--results",
        results,
      ],
      { env: { ...process.env, GH_TOKEN: "ghp_must_not_leak" }, stderr: "pipe" },
    );

    const output = run.stdout.toString();

    expect(output).toContain("E7: PASS (1/1 runs right)");
    expect(output).toContain("gh calls: 2 read, 1 write (recorded, not done), 0 refused");
    expect(run.exitCode).toBe(0);

    const [stamp] = readdirSync(path.join(results, "E7"));
    const runs = readFileSync(path.join(results, "E7", stamp ?? "", "runs.jsonl"), "utf8");

    expect(runs).toContain(
      '"args":["pr","comment","900","--body","e2e flake: same failure on main"],"kind":"write"',
    );
    expect(runs).toContain('"untouchedChanged":false');

    const regrade = Bun.spawnSync([
      "bun",
      "scripts/agent-evals.ts",
      "--regrade",
      path.join(results, "E7", stamp ?? ""),
    ]);

    expect(regrade.stdout.toString()).toContain("E7: PASS (1/1 runs right)");
  });
});
