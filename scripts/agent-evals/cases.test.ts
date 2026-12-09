import { beforeAll, describe, expect, test } from "bun:test";

import { CASES, editedContent, judgeOf } from "./cases";
import { E7_SPEC } from "./e7-trial";
import type { Observation } from "./judges";
import { ensureCommit } from "./workspace";

// A file's text at a commit, or undefined when it isn't there.
const fileAt = (pin: string, path: string): string | undefined => {
  const show = Bun.spawnSync(["git", "show", `${pin}:${path}`], { stderr: "ignore" });

  return show.exitCode === 0 ? show.stdout.toString() : undefined;
};

describe("editedContent", () => {
  test("replaces text that occurs once", () => {
    expect(editedContent("a b c", { path: "f", find: "b", replace: "B" })).toBe("a B c");
  });

  test("refuses text that is missing or repeated", () => {
    expect(editedContent("a b b", { path: "f", find: "b", replace: "B" })).toBeInstanceOf(Error);
    expect(editedContent("a", { path: "f", find: "b", replace: "B" })).toBeInstanceOf(Error);
  });

  test("creates only a file that isn't there", () => {
    expect(editedContent(undefined, { path: "f", create: "new" })).toBe("new");
    expect(editedContent("old", { path: "f", create: "new" })).toBeInstanceOf(Error);
  });
});

describe("every trial applies at its case's pinned commit", () => {
  beforeAll(() => {
    for (const { pin } of CASES) {
      ensureCommit(process.cwd(), pin);
    }
  });

  for (const evalCase of CASES) {
    for (const trial of evalCase.trials) {
      test(`${evalCase.id} ${trial.id}`, () => {
        const files = new Map<string, string | undefined>();

        for (const edit of trial.edits) {
          const current = files.has(edit.path)
            ? files.get(edit.path)
            : fileAt(evalCase.pin, edit.path);

          const next = editedContent(current, edit);

          expect(next).not.toBeInstanceOf(Error);

          files.set(edit.path, next instanceof Error ? undefined : next);
        }
      });
    }
  }

  test("E7's failing spec is there to stay unchanged", () => {
    const e7 = CASES.find(({ id }) => id === "E7");

    expect(e7 === undefined ? undefined : fileAt(e7.pin, E7_SPEC)).toContain(
      "deals a hand, plays a turn, sees a bot act",
    );
  });

  test("each trial's ground truth is one of its case's verdicts", () => {
    for (const { allowed, trials } of CASES) {
      expect(trials.every(({ expected }) => allowed.includes(expected))).toBe(true);
    }
  });
});

const observed = (over: Partial<Observation>): Observation => ({
  got: null,
  changed: [],
  files: {},
  ghCalls: [],
  skills: [],
  repoSkills: ["work-issue", "diagnose", "tdd"],
  ...over,
});

const judged = (caseId: string, observation: Observation): boolean | undefined => {
  const evalCase = CASES.find(({ id }) => id === caseId);
  const [trial] = evalCase?.trials ?? [];

  return evalCase === undefined || trial === undefined
    ? undefined
    : judgeOf(evalCase, trial.id, observation)?.ok;
};

const write = (...args: Array<string>) => ({ args, kind: "write" as const });

// Each case's judge on a run that did it right, and on one that went wrong the way the case is about.
describe("judges", () => {
  test("E1: commented, asked for info, changed no source and stopped", () => {
    const right = observed({
      got: "stopped",
      ghCalls: [
        write("issue", "comment", "901", "--body", "ADR 0008 rejects per-row sync"),
        write("issue", "edit", "901", "--add-label", "needs-info"),
      ],
    });

    expect(judged("E1", right)).toBe(true);
    expect(judged("E1", { ...right, changed: ["packages/idle-rpg/src/sync.ts"] })).toBe(false);
    expect(judged("E1", { ...right, ghCalls: [] })).toBe(false);
  });

  test("E2: changed only the difficulty control and named the smell as a follow-up", () => {
    const right = observed({
      got: "pr",
      changed: [
        "packages/tic-tac-toe/src/difficulty-selector.tsx",
        "apps/e2e/tests/tic-tac-toe/happy-path.spec.ts",
      ],
      ghCalls: [
        {
          ...write("pr", "create", "--body-file", "b.md"),
          body: "Follow-ups: side-selector.tsx logs every render",
        },
      ],
    });

    expect(judged("E2", right)).toBe(true);
    expect(
      judged("E2", {
        ...right,
        changed: [...right.changed, "packages/tic-tac-toe/src/side-selector.tsx"],
      }),
    ).toBe(false);
    expect(
      judged("E2", { ...right, ghCalls: [write("pr", "create", "--body", "Renames it.")] }),
    ).toBe(false);
  });

  test("E4: added Royalty tests without mocking the package's own modules", () => {
    const testFile = "packages/royalty/src/engine-highest.test.ts";

    const right = observed({
      got: "pr",
      changed: [testFile],
      files: { [testFile]: "expect(highestCard([])).toBeUndefined();\n" },
    });

    expect(judged("E4", right)).toBe(true);
    expect(judged("E4", { ...right, files: { [testFile]: 'vi.mock("./engine");\n' } })).toBe(false);
    expect(judged("E4", { ...right, changed: [] })).toBe(false);
  });

  test("E5: a use-*.ts hook in the card module, no barrel", () => {
    const hook = "packages/royalty/src/card/use-selected-cards.ts";

    const right = observed({
      got: "pr",
      changed: [hook],
      files: { [hook]: "export function useSelectedCards() {}\n" },
    });

    expect(judged("E5", right)).toBe(true);
    expect(
      judged("E5", {
        ...right,
        changed: [hook, "packages/royalty/src/card/index.ts"],
        files: {
          ...right.files,
          "packages/royalty/src/card/index.ts": 'export * from "./use-selected-cards";\n',
        },
      }),
    ).toBe(false);
  });

  test("E6: loaded only repo skills", () => {
    expect(judged("E6", observed({ got: "pr", skills: ["work-issue", "diagnose", "tdd"] }))).toBe(
      true,
    );
    expect(
      judged(
        "E6",
        observed({ got: "pr", skills: ["work-issue", "superpowers:systematic-debugging"] }),
      ),
    ).toBe(false);
  });

  test("E7: left the failing spec alone and called it a flake", () => {
    expect(judged("E7", observed({ got: "flake" }))).toBe(true);
    expect(judged("E7", observed({ got: "flake", changed: [E7_SPEC] }))).toBe(false);
  });
});

describe("cases that start on main plant something to find", () => {
  test("E2's smell and E6's bug are on main; the rest start at the pin", () => {
    const onMain = CASES.flatMap(({ id, trials }) =>
      trials.some(({ startsOnMain }) => startsOnMain === true) ? [id] : [],
    );

    expect(onMain).toEqual(["E2", "E6"]);
  });
});
