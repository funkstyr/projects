import { expect, test } from "bun:test";

import { measureSources } from "./lint-measure";

const statements = (count: number): string =>
  Array.from({ length: count }, (_, i) => `export const v${i} = ${i};`).join("\n");

// 21 paths: one `if` per argument past the first.
const branchy = (name: string, ifs: number): string =>
  [
    `export function ${name}(n: number): number {`,
    ...Array.from({ length: ifs }, (_, i) => `  if (n === ${i}) return ${i};`),
    "  return -1;",
    "}",
  ].join("\n");

test("measures a file over the repo's 400 lines, not counting blank lines or comments", () => {
  const padded = `${statements(401)}\n\n// a comment\n\n`;

  expect(
    measureSources([
      { file: "src/big.ts", text: padded },
      { file: "src/small.ts", text: `${statements(400)}\n\n\n// more` },
    ]),
  ).toEqual([{ file: "src/big.ts", rule: "max-lines", key: "src/big.ts", value: 401 }]);
});

test("measures a function over the repo's complexity of 20, by name", () => {
  expect(
    measureSources([{ file: "a.ts", text: `${branchy("pick", 20)}\n${branchy("fine", 19)}\n` }]),
  ).toEqual([{ file: "a.ts", rule: "complexity", key: "function `pick`", value: 21 }]);
});

test("measures nothing for no files", () => {
  expect(measureSources([])).toEqual([]);
});
