import { describe, expect, test } from "bun:test";

import { measureOf, ratchetViolations, violationItem, warnedMeasures } from "./lint-ratchet";
import type { Measure } from "./lint-ratchet";

const lines = (file: string, value: number): Measure => ({
  file,
  rule: "max-lines",
  key: file,
  value,
});

const fn = (file: string, key: string, value: number): Measure => ({
  file,
  rule: "complexity",
  key,
  value,
});

describe("measureOf", () => {
  test("reads oxlint's max-lines and complexity messages", () => {
    expect(measureOf("a.ts", "eslint(max-lines)", "File has too many lines (663).")).toEqual(
      lines("a.ts", 663),
    );
    expect(
      measureOf(
        "a.ts",
        "eslint(complexity)",
        "function `replay` has a complexity of 27. Maximum allowed is 20.",
      ),
    ).toEqual(fn("a.ts", "function `replay`", 27));
    expect(
      measureOf(
        "a.ts",
        "eslint(complexity)",
        "async function has a complexity of 23. Maximum allowed is 20.",
      ),
    ).toEqual(fn("a.ts", "async function", 23));
  });

  test("ignores other rules", () => {
    expect(
      measureOf("a.ts", "eslint(no-console)", "File has too many lines (663)."),
    ).toBeUndefined();
  });
});

describe("ratchetViolations", () => {
  test("fails a file pushed from under the limit to over it", () => {
    expect(ratchetViolations([lines("a.ts", 412)], [])).toEqual([
      { ...lines("a.ts", 412), kind: "crossed", before: undefined },
    ]);
  });

  test("fails lines added to a file already over the limit", () => {
    expect(ratchetViolations([lines("big.ts", 671)], [lines("big.ts", 663)])).toEqual([
      { ...lines("big.ts", 671), kind: "grew", before: 663 },
    ]);
  });

  test("passes a file over the limit that stayed the same size or shrank", () => {
    expect(
      ratchetViolations(
        [lines("big.ts", 663), lines("b.ts", 500)],
        [lines("big.ts", 663), lines("b.ts", 520)],
      ),
    ).toEqual([]);
  });

  test("fails a function that newly crosses the complexity limit, or grows over it", () => {
    const head = [fn("r.ts", "function `replay`", 28), fn("r.ts", "function `deal`", 21)];
    const base = [fn("r.ts", "function `replay`", 27)];

    expect(ratchetViolations(head, base).map((v) => `${v.key} ${v.kind}`)).toEqual([
      "function `deal` crossed",
      "function `replay` grew",
    ]);
  });

  test("passes a function over the limit that only moved, by matching it by name", () => {
    expect(
      ratchetViolations(
        [fn("r.ts", "function `replay`", 27)],
        [fn("r.ts", "function `replay`", 27)],
      ),
    ).toEqual([]);
  });

  test("pairs anonymous functions of one kind largest first, so a second one crossing fails", () => {
    const head = [fn("s.ts", "async function", 23), fn("s.ts", "async function", 22)];
    const base = [fn("s.ts", "async function", 23)];

    expect(ratchetViolations(head, base)).toEqual([
      { ...fn("s.ts", "async function", 22), kind: "crossed", before: undefined },
    ]);
  });
});

describe("warnedMeasures", () => {
  test("keeps only the rule HEAD's lint warned on for each file, so a max-lines exemption holds", () => {
    // engine.ts is exempt from max-lines but warns for complexity.
    const measured = [
      lines("engine.ts", 698),
      fn("engine.ts", "function `plays`", 31),
      lines("big.ts", 663),
    ];

    const warned = [
      { file: "engine.ts", rule: "eslint(complexity)" },
      { file: "big.ts", rule: "eslint(max-lines)" },
    ];

    expect(warnedMeasures(measured, warned)).toEqual([
      fn("engine.ts", "function `plays`", 31),
      lines("big.ts", 663),
    ]);
  });

  test("so an exempt file growing past its merge base raises nothing for max-lines", () => {
    const head = warnedMeasures(
      [lines("engine.ts", 698)],
      [{ file: "engine.ts", rule: "eslint(complexity)" }],
    );

    expect(ratchetViolations(head, [lines("engine.ts", 697)])).toEqual([]);
  });
});

test("violationItem says what crossed or grew, and from what", () => {
  expect(violationItem({ ...lines("big.ts", 671), kind: "grew", before: 663 })).toBe(
    "- `big.ts` **max-lines**: 671 lines, grew from 663",
  );
  expect(
    violationItem({ ...fn("r.ts", "function `deal`", 21), kind: "crossed", before: undefined }),
  ).toBe("- `r.ts` **complexity**: function 'deal': complexity 21, newly over the limit");
});
