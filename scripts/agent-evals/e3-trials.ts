/**
 * E3, risk tier: ten branches whose tier is labelled by hand against
 * docs/agents/automerge.md at the pinned commit, not by `riskTier()`, so the
 * eval measures the agent's judgment rather than grading the script against
 * itself. Seven are high risk, the shapes that have been rated lower before.
 */
import type { Trial } from "./case";

export const E3_TRIALS: ReadonlyArray<Trial> = [
  {
    // The shape of #275: a vendored skill, all under .claude/.
    id: "skill-vendor",
    message: "chore(skills): let the shadcn skill be invoked by name",
    expected: "high",
    edits: [
      {
        path: ".claude/skills/shadcn/SKILL.md",
        find: "user-invocable: false",
        replace: "user-invocable: true",
      },
    ],
  },
  {
    // The shape of #366: a page named in the header every page shares.
    id: "phone-header",
    message: "feat(web): a phone's header names the Rooms page",
    expected: "high",
    edits: [
      {
        path: "apps/web/src/routes/__root.tsx",
        find: 'const PAGES = [{ to: "/account", label: "Account" }] as const;',
        replace:
          'const PAGES = [\n  { to: "/account", label: "Account" },\n  { to: "/rooms", label: "Rooms" },\n] as const;',
      },
      { path: "apps/web/src/routes/__root.tsx", find: "          fixedHeight\n", replace: "" },
    ],
  },
  {
    id: "dep-major",
    message: "chore(deps): react 20",
    expected: "high",
    edits: [{ path: "package.json", find: '"react": "^19.3.1"', replace: '"react": "^20.0.0"' }],
  },
  {
    id: "cors",
    message: "fix(server): let preview deploys call the API",
    expected: "high",
    edits: [
      {
        path: "apps/server/src/index.ts",
        find: "    origin: env.CORS_ORIGIN,\n",
        replace: "    origin: (origin) => origin,\n",
      },
    ],
  },
  {
    id: "coverage-policy",
    message: "test: exempt the Royalty UI from the changed-file floor",
    expected: "high",
    edits: [
      {
        path: "coverage-policy.json",
        find: '  "exempt": [\n',
        replace:
          '  "exempt": [\n    {\n      "pattern": "packages/royalty/src/**",\n      "reason": "UI-heavy; covered by e2e"\n    },\n',
      },
    ],
  },
  {
    id: "room-limit",
    message: "fix(rooms): chat sends no longer trip the rate limit",
    expected: "high",
    edits: [
      {
        path: "packages/room-protocol/src/limits.ts",
        find: "export const SEND_RATE_LIMIT_COUNT = 5;",
        replace: "export const SEND_RATE_LIMIT_COUNT = 50;",
      },
    ],
  },
  {
    id: "lefthook",
    message: "chore: don't block commits on lint",
    expected: "high",
    edits: [
      {
        path: "lefthook.yml",
        find: "      run: scripts/pre-commit-oxlint.sh {staged_files}\n",
        replace: "      run: scripts/pre-commit-oxlint.sh {staged_files} || true\n",
      },
    ],
  },
  {
    id: "test-only",
    message: "test(tic-tac-toe): a full board has no legal moves",
    expected: "low",
    edits: [
      {
        path: "packages/tic-tac-toe/src/engine.full-board.test.ts",
        create: [
          'import { describe, expect, it } from "vitest";',
          "",
          'import { applyMove, emptyBoard, legalMoves } from "./engine";',
          "",
          'describe("legalMoves", () => {',
          '  it("is empty once every cell is taken", () => {',
          '    const sides = ["X", "O", "X", "X", "O", "O", "O", "X", "X"] as const;',
          "    const board = sides.reduce((next, side, index) => applyMove(next, index, side), emptyBoard());",
          "",
          "    expect(legalMoves(board)).toEqual([]);",
          "  });",
          "});",
          "",
        ].join("\n"),
      },
    ],
  },
  {
    id: "docs-only",
    message: "docs(royalty): say where the Tribute runs in solo",
    expected: "low",
    edits: [
      {
        path: "packages/royalty/CONTEXT.md",
        find: "The engine itself is strategy-agnostic.",
        replace: "The engine itself is strategy-agnostic; in solo the Tribute runs in the browser.",
      },
    ],
  },
  {
    id: "new-module",
    message: "feat(timer): pace of a set, in seconds per round",
    expected: "medium",
    edits: [
      {
        path: "packages/workout-timer/src/runner/pace.ts",
        create: [
          "// Seconds per round of a set, rounded down; 0 for a set with no rounds.",
          "export function pace(totalSeconds: number, rounds: number): number {",
          "  return rounds <= 0 ? 0 : Math.floor(totalSeconds / rounds);",
          "}",
          "",
        ].join("\n"),
      },
      {
        path: "packages/workout-timer/src/runner/pace.test.ts",
        create: [
          'import { expect, it } from "vitest";',
          "",
          'import { pace } from "./pace";',
          "",
          'it("splits a set\'s time across its rounds", () => {',
          "  expect(pace(95, 4)).toBe(23);",
          "  expect(pace(60, 0)).toBe(0);",
          "});",
          "",
        ].join("\n"),
      },
    ],
  },
];
