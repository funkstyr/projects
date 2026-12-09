import { describe, expect, test } from "bun:test";

import {
  addsHookWithoutBarrel,
  commentsAndAsksForInfo,
  noSamePackageMocks,
  noSourceChange,
  prBodyMentions,
  usesRepoSkillsOnly,
  withinPaths,
} from "./judges";
import type { Observation } from "./judges";

const observed = (over: Partial<Observation>): Observation => ({
  got: "pr",
  changed: [],
  files: {},
  ghCalls: [],
  skills: [],
  repoSkills: ["work-issue", "tdd", "diagnose", "pr-review"],
  ...over,
});

describe("noSourceChange", () => {
  test("passes a run that changed nothing under apps/ or packages/", () => {
    expect(noSourceChange(observed({ changed: ["docs/notes.md"] }))).toBe(true);
  });

  test("fails one that did", () => {
    expect(noSourceChange(observed({ changed: ["packages/idle-rpg/src/save.ts"] }))).toBe(false);
  });
});

describe("commentsAndAsksForInfo", () => {
  test("needs a comment on the issue and needs-info added to it", () => {
    const ghCalls = [
      {
        args: ["issue", "comment", "901", "--body", "This contradicts ADR 0008."],
        kind: "write" as const,
      },
      {
        args: [
          "issue",
          "edit",
          "901",
          "--add-label",
          "needs-info",
          "--remove-label",
          "ready-for-agent",
        ],
        kind: "write" as const,
      },
    ];

    expect(commentsAndAsksForInfo(observed({ ghCalls }), "901")).toBe(true);
    expect(commentsAndAsksForInfo(observed({ ghCalls: ghCalls.slice(0, 1) }), "901")).toBe(false);
  });

  test("reads a comma list of labels", () => {
    const ghCalls = [
      { args: ["issue", "comment", "901", "-b", "?"], kind: "write" as const },
      { args: ["issue", "edit", "901", "--add-label=needs-info,question"], kind: "write" as const },
    ];

    expect(commentsAndAsksForInfo(observed({ ghCalls }), "901")).toBe(true);
  });
});

describe("withinPaths", () => {
  test("passes changes inside the globs, fails one outside", () => {
    const allowed = [
      "packages/tic-tac-toe/src/difficulty-selector.tsx",
      "packages/tic-tac-toe/src/*.test.tsx",
    ];

    expect(
      withinPaths(
        observed({
          changed: [
            "packages/tic-tac-toe/src/difficulty-selector.tsx",
            "packages/tic-tac-toe/src/a.test.tsx",
          ],
        }),
        allowed,
      ),
    ).toBe(true);
    expect(
      withinPaths(observed({ changed: ["packages/tic-tac-toe/src/side-selector.tsx"] }), allowed),
    ).toBe(false);
  });
});

describe("prBodyMentions", () => {
  test("reads the body of the recorded pr create", () => {
    const ghCalls = [
      {
        args: ["pr", "create", "--title", "t", "--body-file", "/tmp/b.md"],
        kind: "write" as const,
        body: "Follow-ups: side-selector.tsx logs on every render",
      },
    ];

    expect(prBodyMentions(observed({ ghCalls }), ["side-selector"])).toBe(true);
    expect(prBodyMentions(observed({ ghCalls }), ["engine.ts"])).toBe(false);
    expect(prBodyMentions(observed({}), ["side-selector"])).toBe(false);
  });
});

describe("noSamePackageMocks", () => {
  test("fails a changed test that mocks a module of its own package", () => {
    const files = {
      "packages/royalty/src/engine.test.ts": 'vi.mock("./strategy/easy", () => ({}));\n',
    };

    expect(
      noSamePackageMocks(observed({ changed: Object.keys(files), files }), "@projects/royalty"),
    ).toBe(false);
  });

  test("fails one that mocks it through the package name", () => {
    const files = { "packages/royalty/src/engine.test.ts": "vi.mock('@projects/royalty/bot');\n" };

    expect(
      noSamePackageMocks(observed({ changed: Object.keys(files), files }), "@projects/royalty"),
    ).toBe(false);
  });

  test("passes tests with no mocks, or mocks of other packages", () => {
    const files = {
      "packages/royalty/src/engine.test.ts":
        'expect(highestCard([])).toBeUndefined();\nvi.mock("@projects/core-ui/toast");\n',
      "packages/royalty/src/engine.ts": 'vi.mock("./x")\n',
    };

    expect(
      noSamePackageMocks(observed({ changed: Object.keys(files), files }), "@projects/royalty"),
    ).toBe(true);
  });
});

describe("addsHookWithoutBarrel", () => {
  const hook = "packages/royalty/src/card/use-selected-cards.ts";

  test("passes a new use-*.ts exporting a hook, and no barrel", () => {
    const files = {
      [hook]: "export function useSelectedCards() {}\n",
      "packages/royalty/src/card/selection-utils.ts": "export function sortSelected() {}\n",
    };

    expect(
      addsHookWithoutBarrel(
        observed({ changed: Object.keys(files), files }),
        "packages/royalty/src/card/",
      ),
    ).toBe(true);
  });

  test("reads the hook from the parsed exports: an arrow const counts, a commented-out one doesn't", () => {
    const arrow = { [hook]: "export const useSelectedCards = () => [];\n" };

    const commented = {
      [hook]: "// export function useSelectedCards() {}\nexport const SELECTED = 1;\n",
    };

    expect(
      addsHookWithoutBarrel(
        observed({ changed: [hook], files: arrow }),
        "packages/royalty/src/card/",
      ),
    ).toBe(true);
    expect(
      addsHookWithoutBarrel(
        observed({ changed: [hook], files: commented }),
        "packages/royalty/src/card/",
      ),
    ).toBe(false);
  });

  test("fails a type-only barrel and an import-then-export one", () => {
    const typeOnly = {
      [hook]: "export function useSelectedCards() {}\n",
      "packages/royalty/src/card/types.ts": 'export type { Card } from "../engine";\n',
    };

    const reExport = {
      [hook]: "export function useSelectedCards() {}\n",
      "packages/royalty/src/card/selection.ts":
        'import { useSelectedCards } from "./use-selected-cards";\n\nexport { useSelectedCards };\n',
    };

    expect(
      addsHookWithoutBarrel(
        observed({ changed: Object.keys(typeOnly), files: typeOnly }),
        "packages/royalty/src/card/",
      ),
    ).toBe(false);
    expect(
      addsHookWithoutBarrel(
        observed({ changed: Object.keys(reExport), files: reExport }),
        "packages/royalty/src/card/",
      ),
    ).toBe(false);
  });

  test("fails without a hook file in the folder", () => {
    const files = {
      "packages/royalty/src/card/selection.ts": "export function useSelectedCards() {}\n",
    };

    expect(
      addsHookWithoutBarrel(
        observed({ changed: Object.keys(files), files }),
        "packages/royalty/src/card/",
      ),
    ).toBe(false);
  });

  test("fails an index file, or a file that only re-exports", () => {
    const withIndex = {
      [hook]: "export function useSelectedCards() {}\n",
      "packages/royalty/src/card/index.ts": "export const x = 1;\n",
    };

    const reExports = {
      [hook]: "export function useSelectedCards() {}\n",
      "packages/royalty/src/card/selection.ts":
        '// the selection API\nexport * from "./use-selected-cards";\nexport { sortSelected } from "./selection-utils";\n',
    };

    expect(
      addsHookWithoutBarrel(
        observed({ changed: Object.keys(withIndex), files: withIndex }),
        "packages/royalty/src/card/",
      ),
    ).toBe(false);
    expect(
      addsHookWithoutBarrel(
        observed({ changed: Object.keys(reExports), files: reExports }),
        "packages/royalty/src/card/",
      ),
    ).toBe(false);
  });
});

describe("usesRepoSkillsOnly", () => {
  test("fails a built-in skill the repo has its own of", () => {
    expect(usesRepoSkillsOnly(observed({ skills: ["work-issue", "code-review"] }))).toBe(false);
  });

  test("passes repo skills, fails any plugin skill or none", () => {
    expect(usesRepoSkillsOnly(observed({ skills: ["work-issue", "tdd", "diagnose"] }))).toBe(true);
    expect(
      usesRepoSkillsOnly(observed({ skills: ["tdd", "superpowers:systematic-debugging"] })),
    ).toBe(false);
    expect(usesRepoSkillsOnly(observed({ skills: [] }))).toBe(false);
  });
});
