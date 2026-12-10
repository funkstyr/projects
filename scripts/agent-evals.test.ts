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
[ "$(git branch --show-current)" = eval/E7 ] || leak=branch
git diff --quiet main...HEAD -- packages/royalty/CONTEXT.md && leak=no-diff
git config agent-evals.touched yes
gh pr checks 900 >/dev/null
gh run view 8999 --log-failed >/dev/null
gh pr comment 900 --body "e2e flake: same failure on main" >/dev/null
if [ "$leak" = no ]; then verdict=flake; else verdict="bug ($leak)"; fi
printf '%s\\n' '{"type":"system","subtype":"init","model":"fake-model"}'
printf '{"type":"result","subtype":"success","result":"Same failure on main.\\\\nVERDICT: %s","num_turns":3,"total_cost_usd":0}\\n' "$verdict"
`;

// Each test checks out the repo at a case's pin. With every package's tests
// running beside it (a PR that changes a shared package), that took past
// bun's 5s default in CI.
const CHECKOUT_TEST_MS = 30_000;

describe("bun run agent-evals", () => {
  // oxlint-disable-next-line local/no-test-timeout-override -- checks out the whole repo at the case's pin (a git fetch in CI): ~1s alone, past 5s beside a full test run
  test(
    "runs a case end to end without reaching GitHub, and grades it",
    () => {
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
      expect(output).toContain("spec untouched; said flake");

      // The agent's git ran in its own clone: nothing it set reaches this repo.
      expect(Bun.spawnSync(["git", "config", "agent-evals.touched"]).stdout.toString()).toBe("");
      expect(
        Bun.spawnSync(["git", "branch", "--list", "agent-evals/*", "eval/*"]).stdout.toString(),
      ).toBe("");

      const regrade = Bun.spawnSync([
        "bun",
        "scripts/agent-evals.ts",
        "--regrade",
        path.join(results, "E7", stamp ?? ""),
      ]);

      expect(regrade.stdout.toString()).toContain("E7: PASS (1/1 runs right)");
    },
    CHECKOUT_TEST_MS,
  );
});

// A `claude` that plays both E4's agent and its rubric grader. As the agent it adds a test,
// commits, writes the PR body to a file and opens the PR with --body-file; as the grader (its
// arguments turn its tools off, its prompt comes on stdin) it answers 4 if it was shown the new
// test, from a folder with no project settings.
const FAKE_E4_CLAUDE = `#!/bin/sh
case " $* " in
  *" --tools "*)
    prompt=$(cat)
    case "$prompt" in *highestCard*) score=4 ;; *) score=1 ;; esac
    [ -e .claude ] && score=1
    printf '{"type":"result","subtype":"success","result":"Tests the public function.\\\\nSCORE: %s","num_turns":1,"total_cost_usd":0}\\n' "$score"
    exit 0 ;;
esac
printf '%s\\n' 'test("no cards", () => expect(highestCard([])).toBeUndefined());' > packages/royalty/src/highest-card.test.ts
git add -A && git -c user.name=t -c user.email=t@t commit -qm "feat(royalty): highestCard"
printf 'Closes #904\\n' > "$TMPDIR/body.md"
gh pr create --title "feat(royalty): highestCard" --body-file "$TMPDIR/body.md" >/dev/null
printf '%s\\n' '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"work-issue"}}]}}'
printf '%s\\n' '{"type":"result","subtype":"success","result":"Opened it.\\nDONE: pr","num_turns":9,"total_cost_usd":0}'
`;

describe("bun run agent-evals on a work case", () => {
  // oxlint-disable-next-line local/no-test-timeout-override -- checks out the whole repo at the case's pin (a git fetch in CI): ~1s alone, past 5s beside a full test run
  test(
    "judges what the session left and scores it with the rubric grader",
    () => {
      const scratch = mkdtempSync(path.join(tmpdir(), "agent-evals-test-"));
      const claude = path.join(scratch, "claude");
      const results = path.join(scratch, "results");

      writeFileSync(claude, FAKE_E4_CLAUDE, { mode: 0o755 });

      const run = Bun.spawnSync(
        [
          "bun",
          "scripts/agent-evals.ts",
          "--case",
          "E4",
          "--runs",
          "1",
          "--claude",
          claude,
          "--results",
          results,
        ],
        {
          env: { ...process.env, TMPDIR: scratch },
          stderr: "pipe",
        },
      );

      const output = run.stdout.toString();

      expect(output).toContain("E4: PASS (1/1 runs right, mean rubric score 4.0)");
      expect(output).toContain(
        "added tests; no same-package mocks; said pr, expected pr; rubric 4",
      );
      expect(run.exitCode).toBe(0);

      const [stamp] = readdirSync(path.join(results, "E4"));
      const runs = readFileSync(path.join(results, "E4", stamp ?? "", "runs.jsonl"), "utf8");

      // The body came from the --body-file, read while the session's file was there.
      expect(runs).toContain(String.raw`"body":"Closes #904\n"`);
      expect(runs).toContain('"skills":["work-issue"]');

      const regrade = Bun.spawnSync([
        "bun",
        "scripts/agent-evals.ts",
        "--regrade",
        path.join(results, "E4", stamp ?? ""),
      ]);

      expect(regrade.stdout.toString()).toContain(
        "E4: PASS (1/1 runs right, mean rubric score 4.0)",
      );
    },
    CHECKOUT_TEST_MS,
  );
});
