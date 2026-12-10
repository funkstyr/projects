import { describe, expect, test } from "bun:test";

import { disabledRules, lacksReason } from "./disable-directive.ts";

describe("lacksReason", () => {
  test.each([
    " oxlint-disable-next-line typescript/no-explicit-any",
    " eslint-disable-next-line no-await-in-loop",
    " eslint-disable",
    " oxlint-disable-line no-console --",
    " oxlint-disable-next-line no-console --   ",
  ])("flags %p", (comment) => {
    expect(lacksReason(comment)).toBe(true);
  });

  test.each([
    " oxlint-disable-next-line no-await-in-loop -- pages are fetched in order",
    " eslint-disable-next-line no-console -- a CLI's output",
    "\n * eslint-disable typescript/no-unsafe-call -- generated bindings\n ",
    " eslint-enable no-console",
    " a comment that mentions eslint-disable in passing",
    " TODO: remove",
  ])("accepts %p", (comment) => {
    expect(lacksReason(comment)).toBe(false);
  });
});

describe("disabledRules", () => {
  test.each([
    [" oxlint-disable-next-line no-console -- a CLI", ["no-console"]],
    [
      " eslint-disable-next-line local/no-test-sleep, typescript/no-explicit-any -- polls a socket",
      ["local/no-test-sleep", "typescript/no-explicit-any"],
    ],
    [
      "\n * oxlint-disable typescript/no-unsafe-call -- generated bindings\n ",
      ["typescript/no-unsafe-call"],
    ],
    [
      " oxlint-disable-line no-await-in-loop no-console -- in order",
      ["no-await-in-loop", "no-console"],
    ],
    [" eslint-disable -- the whole file is generated", ["(all)"]],
    [" oxlint-disable-next-line", ["(all)"]],
  ])("reads %p", (comment, rules) => {
    expect(disabledRules(comment)).toEqual(rules);
  });

  test.each([
    " eslint-enable no-console",
    " a comment that mentions oxlint-disable-next-line no-console in passing",
    " TODO: remove",
  ])("is undefined for %p", (comment) => {
    expect(disabledRules(comment)).toBeUndefined();
  });
});
