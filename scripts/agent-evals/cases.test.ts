import { beforeAll, describe, expect, test } from "bun:test";

import { CASES, editedContent } from "./cases";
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

    expect(e7?.untouched === undefined ? undefined : fileAt(e7.pin, e7.untouched)).toContain(
      "deals a hand, plays a turn, sees a bot act",
    );
  });

  test("each trial's ground truth is one of its case's verdicts", () => {
    for (const { allowed, trials } of CASES) {
      expect(trials.every(({ expected }) => allowed.includes(expected))).toBe(true);
    }
  });
});
