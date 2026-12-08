import { describe, expect, test } from "bun:test";

import { lacksReason } from "./disable-directive.ts";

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
