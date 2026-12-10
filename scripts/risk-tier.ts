// A PR's risk tier, as docs/agents/automerge.md defines it, from the files it
// changes and their line counts (`git diff --numstat`). The quality report
// shows it, and the `risk` check (scripts/risk-gate.ts) fails a high-risk PR
// labelled `automerge` until a person approves it. This file is the one list of
// high-risk paths: the doc's list is checked against it by scripts/risk-tier.test.ts.

export type Tier = "low" | "medium" | "high";

export type FileChange = { file: string; lines: number };

export type RiskTier = { tier: Tier; reason: string };

/**
 * Every script the quality gate runs: what each gate-manifest step, hook, lefthook
 * and the gate workflows call, and every local module those import
 * (scripts/gate-closure.ts). scripts/risk-tier.test.ts fails when one is missing.
 * Their tests aren't listed, so a test-only change keeps its tier.
 */
export const GATE_SCRIPTS: ReadonlyArray<string> = [
  "apps/rooms-worker/scripts/check-bundle.ts",
  "scripts/{ai-review-gate,audit,bun-coverage,bundle-report,bundle-size,changed-files}.ts",
  "scripts/{check-alerts,check-ark,check-claude-md,check-edited-file,check-exports,check-pr-title}.ts",
  "scripts/{check-route-parity,check-wire-fixtures,claude-md-listings,doc-commands}.ts",
  "scripts/{coverage,coverage-floor,coverage-ratchet,coverage-report,doc-references}.ts",
  "scripts/{e2e-report,e2e-results,flake-gate,flake-targets,flaky-ledger}.ts",
  "scripts/{gate,gate-closure,gate-manifest,guard-protected-files,import-closure}.ts",
  "scripts/{initial-load,lint-measure,lint-ratchet,lint-report,lint-suppression-budget}.ts",
  "scripts/{lint-warnings,suppression-budget,suppression-inventory}.ts",
  "scripts/{lint-workflows,max-lines-ceilings,mutation,mutation-modules,mutation-plan,mutation-ratchet,stryker-sandbox}.ts",
  "scripts/package-exports.ts",
  "scripts/{protected-paths,quality-report,quality-section,quality-summary}.ts",
  "scripts/{risk-gate,risk-report,risk-tier,route-parity,server-safe-modules,shell-writes}.ts",
  "scripts/pre-commit-oxlint.sh",
];

/**
 * The gates themselves, and the instructions and policy agents are judged by: an edit
 * here changes what every later PR is checked against. Markdown counts too, so these
 * skip the tests-and-docs exception below.
 */
export const GATE_CONFIG: ReadonlyArray<string> = [
  "{coverage-policy,coverage-baseline,mutation-baseline,audit-ignore,doctor.config}.json",
  "lint-suppression-budget.json",
  // The sanctioned longer test limits: a new cause there skips the suppression budget.
  "apps/server/test-bun/slow-test.ts",
  "oxlint.config.ts",
  ".oxfmtrc.json",
  "tools/oxlint/**",
  "knip.jsonc",
  "lefthook.yml",
  "turbo.json",
  "package.json",
  "tsconfig.json",
  "vitest.config.ts",
  "packages/config/**",
  ".github/zizmor.yml",
  ...GATE_SCRIPTS,
  ".claude/**",
  ".agents/**",
  "skills-{lock,vendored}.json",
  "**/CLAUDE.md",
  "AGENTS.md",
  "docs/agents/**",
];

/** Changes to any of these make a PR high risk (test files under them don't). */
export const HIGH_RISK_PATHS: ReadonlyArray<{ area: string; patterns: ReadonlyArray<string> }> = [
  {
    area: "authentication or sessions",
    patterns: [
      "packages/auth/**",
      "packages/api/src/routers/account.ts",
      "packages/api/src/lib/**",
      "apps/web/src/middleware/**",
    ],
  },
  { area: "database schema or migrations", patterns: ["packages/db/**"] },
  {
    area: "Room protocol or Room state",
    patterns: [
      "packages/room-protocol/**",
      "packages/room-server/**",
      "apps/rooms-worker/src/{room-store,room-object,lobby-object,room-loader,event-log}.ts",
    ],
  },
  {
    area: "saves, archives or analytics",
    patterns: [
      "**/session-codec.ts",
      "packages/local-store/**",
      "packages/*/src/{storage,legacy-storage}.ts",
      "packages/idle-rpg/src/store/**",
      "**/game-archive.ts",
      "apps/server/src/royalty-archive-sink.ts",
      "apps/rooms-worker/src/analytics-writer.ts",
      "packages/royalty/src/room-signals.ts",
    ],
  },
  {
    area: "deploy, hosting or env config",
    patterns: [
      "**/wrangler.*",
      "**/Dockerfile",
      "docker-compose.yml",
      ".github/workflows/**",
      ".github/actions/**",
      "packages/env/**",
      "apps/rooms-worker/src/worker-env.ts",
    ],
  },
  {
    area: "security-sensitive code",
    patterns: ["apps/server/src/index.ts", "apps/rooms-worker/src/{worker,routes}.ts"],
  },
  {
    area: "the app shell or routing",
    patterns: [
      "packages/game-shell/src/{app-shell,nav-header}.tsx",
      "apps/*/src/router.tsx",
      "apps/*/src/routes/__root.tsx",
    ],
  },
];

/** More changed lines than this, tests, e2e specs and docs aside, is high risk. */
export const MAX_LINES = 800;

const TESTS_AND_DOCS = [
  "**/*.{test,spec}.{ts,tsx}",
  "**/{test,tests,test-bun,__tests__,fixtures,testing}/**",
  "apps/e2e/**",
  "docs/**",
  "**/*.md",
];

/** Repo tooling outside the shipped apps, which `bun check` exercises. */
const TOOLING = [
  "scripts/**",
  "tools/**",
  ".claude/**",
  ".agents/**",
  ".github/ISSUE_TEMPLATE/**",
  "oxlint.config.ts",
  ".oxfmtrc.json",
  "knip.jsonc",
  "lefthook.yml",
  "{coverage-policy,coverage-baseline,audit-ignore}.json",
];

const matcher = (patterns: ReadonlyArray<string>) => {
  const globs = patterns.map((p) => new Bun.Glob(p));

  return (file: string): boolean => globs.some((glob) => glob.match(file));
};

const isTestOrDoc = matcher(TESTS_AND_DOCS);
const isTooling = matcher(TOOLING);

const isGateConfig = matcher(GATE_CONFIG);

const HIGH_RISK = HIGH_RISK_PATHS.map(({ area, patterns }) => ({
  area,
  matches: matcher(patterns),
}));

const count = (n: string): number => (n === "-" ? 0 : Number(n));

/** Parses `git diff --numstat --no-renames`; binary files count as 0 lines. */
export function parseNumstat(text: string): Array<FileChange> {
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const [added = "-", deleted = "-", ...path] = line.split("\t");

      return { file: path.join("\t"), lines: count(added) + count(deleted) };
    });
}

function highRiskReason(files: ReadonlyArray<string>): string | undefined {
  const gates = files.filter((file) => isGateConfig(file));
  const [firstGate] = gates;

  if (firstGate !== undefined) {
    return `gate config: ${firstGate}${gates.length > 1 ? ` and ${gates.length - 1} more` : ""}`;
  }

  for (const { area, matches } of HIGH_RISK) {
    const hits = files.filter((file) => !isTestOrDoc(file) && matches(file));
    const [first] = hits;

    if (first !== undefined) {
      const more = hits.length > 1 ? ` and ${hits.length - 1} more` : "";

      return `${area}: ${first}${more}`;
    }
  }

  return undefined;
}

const lines = (n: number): string => `${n.toLocaleString("en-US")} non-test lines`;

export function riskTier(changes: ReadonlyArray<FileChange>): RiskTier {
  if (changes.length === 0) {
    return { tier: "low", reason: "no changes" };
  }

  const files = changes.map((c) => c.file);
  const highRisk = highRiskReason(files);

  if (highRisk !== undefined) {
    return { tier: "high", reason: highRisk };
  }

  const counted = changes.filter((c) => !isTestOrDoc(c.file));
  const total = counted.reduce((sum, c) => sum + c.lines, 0);

  if (total > MAX_LINES) {
    return { tier: "high", reason: `${lines(total)}, over ${MAX_LINES}` };
  }

  if (counted.every((c) => isTooling(c.file))) {
    return { tier: "low", reason: "only tests, docs or tooling" };
  }

  const ui = counted.some((c) => /\.(?:tsx|css)$/.test(c.file));

  return { tier: "medium", reason: ui ? `UI, ${lines(total)}` : lines(total) };
}
