import { expect, test } from "bun:test";

import { reportedLines } from "./lint-fixture.ts";

const RULE = "disable-directive-inventory";

test("reports every disable comment, line or block", () => {
  const source = [
    "// oxlint-disable-next-line no-console -- a CLI",
    "console.log(1);",
    "/* eslint-disable typescript/no-explicit-any -- generated */",
    "const a = 1; // oxlint-disable-line no-console -- in order",
  ];

  expect(reportedLines(RULE, source)).toEqual([1, 3, 4]);
});

test("leaves directive text in strings and templates, and other comments, alone", () => {
  const source = [
    'const fixture = "// oxlint-disable-next-line local/no-test-sleep -- a fixture";',
    "const block = `/* eslint-disable no-console -- a fixture */`;",
    "// a comment about oxlint-disable-next-line in passing",
    "// eslint-enable no-console",
  ];

  expect(reportedLines(RULE, source)).toEqual([]);
});
