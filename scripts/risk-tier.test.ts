import { describe, expect, test } from "bun:test";

import { parseNumstat, riskTier } from "./risk-tier";

const change = (file: string, lines = 10) => ({ file, lines });

describe("parseNumstat", () => {
  test("adds each file's added and deleted lines, counting a binary file as 0", () => {
    expect(parseNumstat("12\t3\tscripts/a.ts\n-\t-\tlogo.png\n\n")).toEqual([
      { file: "scripts/a.ts", lines: 15 },
      { file: "logo.png", lines: 0 },
    ]);
  });
});

describe("riskTier", () => {
  test("is low for tests, docs and repo tooling only", () => {
    expect(
      riskTier([
        change("packages/royalty/src/engine.test.ts", 300),
        change("apps/e2e/tests/royalty.spec.ts"),
        change("docs/adr/0014-x.md"),
        change("scripts/next-issue.ts"),
        change("scripts/coverage-floor.test.ts"),
        change(".github/ISSUE_TEMPLATE/bug.yml"),
      ]),
    ).toEqual({ tier: "low", reason: "only tests, docs or tooling" });
  });

  test("is high for an edit to the gates themselves, markdown under .claude included", () => {
    const gates = [
      "coverage-policy.json",
      "coverage-baseline.json",
      "oxlint.config.ts",
      "tools/oxlint/local/rules/require-disable-reason.ts",
      "knip.jsonc",
      "lefthook.yml",
      "turbo.json",
      ".claude/settings.json",
      ".claude/skills/work-issue/SKILL.md",
      "scripts/risk-tier.ts",
      "audit-ignore.json",
      ".github/zizmor.yml",
    ];

    expect(gates.map((file) => riskTier([change(file, 1)]).tier)).toEqual(gates.map(() => "high"));
    expect(riskTier([change("coverage-policy.json", 4)]).reason).toBe(
      "gate config: coverage-policy.json",
    );
  });

  // PRD #524: a PR could weaken a gate, or rewrite the rules it is judged by, and automerge.
  test("is high for the gate scripts, their configs, and agent instructions and policy", () => {
    const gates = [
      "scripts/gate-manifest.ts",
      "scripts/coverage-floor.ts",
      "scripts/lint-ratchet.ts",
      "scripts/ai-review-gate.ts",
      "scripts/max-lines-ceilings.ts",
      "scripts/flake-gate.ts",
      "scripts/protected-paths.ts",
      "scripts/shell-writes.ts",
      "apps/rooms-worker/scripts/check-bundle.ts",
      ".oxfmtrc.json",
      "mutation-baseline.json",
      "lint-suppression-budget.json",
      "scripts/lint-suppression-budget.ts",
      "scripts/suppression-budget.ts",
      "scripts/suppression-inventory.ts",
      "apps/server/test-bun/slow-test.ts",
      "package.json",
      "packages/config/vitest.js",
      "packages/config/tsconfig.base.json",
      "CLAUDE.md",
      "packages/royalty/CLAUDE.md",
      "AGENTS.md",
      "docs/agents/automerge.md",
      ".agents/skills/tdd/SKILL.md",
      "skills-lock.json",
    ];

    expect(gates.filter((file) => riskTier([change(file, 1)]).tier !== "high")).toEqual([]);
  });

  test("keeps a gate script's tests, a package's own package.json and other docs at their tier", () => {
    const low = [
      "scripts/coverage-floor.test.ts",
      "scripts/gate-manifest.test.ts",
      "packages/royalty/CONTEXT.md",
      "docs/adr/0013-precompile-arktype.md",
      "scripts/next-issue.ts",
    ];

    expect(low.filter((file) => riskTier([change(file, 1)]).tier !== "low")).toEqual([]);
    expect(riskTier([change("packages/royalty/package.json", 1)]).tier).toBe("medium");
  });

  test("is high for the rooms-worker env schema", () => {
    expect(riskTier([change("apps/rooms-worker/src/worker-env.ts", 1)]).reason).toBe(
      "deploy, hosting or env config: apps/rooms-worker/src/worker-env.ts",
    );
  });

  // The two PRs that automerged as low and medium (PRD #416), as GitHub lists their files.
  test("is high for #275 (the vendored shadcn skill) and #366 (the phone header)", () => {
    const pr275 = [
      ".claude/skills/shadcn/SKILL.md",
      ".claude/skills/shadcn/rules/ui-sdk.md",
      ".claude/skills/shadcn/assets/showcase/state-matrix.tsx",
      ".claude/skills/shadcn/scripts/showcase-coverage.mjs",
      "CLAUDE.md",
      "knip.jsonc",
      "skills-lock.json",
      "skills-vendored.json",
    ].map((file) => change(file, 2));

    const pr366 = [
      change("apps/e2e/tests/phone/signed-in-header.spec.ts", 50),
      change("apps/web/src/components/chat/chat-room.tsx", 23),
      change("apps/web/src/routes/__root.tsx", 5),
      change("apps/web/src/routes/chat.index.tsx", 3),
      change("packages/game-shell/src/nav-current.ts", 12),
      change("packages/game-shell/src/nav-header.tsx", 32),
      change("packages/game-shell/src/nav-menu.tsx", 15),
    ];

    expect(riskTier(pr275).tier).toBe("high");
    expect(riskTier(pr366).tier).toBe("high");
  });

  test("is medium for app code, naming UI and counting lines without tests or docs", () => {
    expect(
      riskTier([
        change("packages/royalty/src/hand/fan-hand.tsx", 400),
        change("packages/royalty/src/hand/fan-layout.ts", 52),
        change("packages/royalty/src/hand/fan-layout.test.ts", 200),
        change("packages/royalty/CONTEXT.md", 5),
      ]),
    ).toEqual({ tier: "medium", reason: "UI, 452 non-test lines" });

    expect(riskTier([change("packages/royalty/src/bot.ts", 40)])).toEqual({
      tier: "medium",
      reason: "40 non-test lines",
    });
  });

  test("is high when it touches a high-risk path, naming the area and the file", () => {
    expect(
      riskTier([
        change("scripts/next-issue.ts"),
        change(".github/workflows/ci.yml"),
        change("apps/web/Dockerfile"),
      ]),
    ).toEqual({
      tier: "high",
      reason: "deploy, hosting or env config: .github/workflows/ci.yml and 1 more",
    });

    expect(riskTier([change("packages/db/src/schema/auth.ts", 2)]).reason).toBe(
      "database schema or migrations: packages/db/src/schema/auth.ts",
    );
    expect(riskTier([change("packages/royalty/src/session-codec.ts")]).tier).toBe("high");
    expect(riskTier([change("apps/static/wrangler.jsonc")]).tier).toBe("high");
  });

  test("leaves a test file under a high-risk path alone", () => {
    expect(riskTier([change("packages/room-server/src/origin.test.ts")]).tier).toBe("low");
  });

  test("is high past 800 non-test lines", () => {
    expect(
      riskTier([
        change("packages/royalty/src/engine.ts", 801),
        change("packages/royalty/src/engine.test.ts", 2000),
      ]),
    ).toEqual({ tier: "high", reason: "801 non-test lines, over 800" });

    expect(riskTier([change("packages/royalty/src/engine.ts", 800)]).tier).toBe("medium");
  });

  test("is low with nothing changed", () => {
    expect(riskTier([])).toEqual({ tier: "low", reason: "no changes" });
  });
});
