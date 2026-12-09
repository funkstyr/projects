import { expect, test } from "bun:test";

import { fixed, reportedLines } from "./lint-fixture.ts";

const RULE = "no-get-by-truthiness";

test("reports a truthiness matcher on a query that throws when nothing matches", () => {
  const invalid = [
    "expect(screen.getByRole('button')).toBeTruthy();",
    "expect(getByText('Hi')).toBeDefined();",
    "expect(screen.getAllByRole('row')).toBeTruthy();",
    "expect(await screen.findByText('Saved')).toBeTruthy();",
    "expect(within(list).getByText('A')).not.toBeNull();",
    "expect(screen.getByLabelText('Name')).not.toBeUndefined();",
    "expect(screen.getByRole('alert')).toBeNull();",
    "expect(screen.getByText('Gone')).toBeFalsy();",
  ];

  expect(reportedLines(RULE, invalid)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

test("leaves queryBy*, other matchers and values derived from the element alone", () => {
  const valid = [
    "expect(screen.queryByRole('alert')).toBeNull();",
    "expect(screen.queryByText('Hi')).toBeTruthy();",
    "expect(screen.getByRole('button').textContent).toBeTruthy();",
    "expect(screen.getByText('A').closest('li')).not.toBeNull();",
    "expect(screen.getAllByRole('row')).toHaveLength(3);",
    "expect(screen.getByRole('button')).toBe(button);",
    "expect(cache.getByKey('a')).toBeTruthy();",
    "expect(budget).toBeTruthy();",
  ];

  expect(reportedLines(RULE, valid)).toEqual([]);
});

test("fixes an assertion that can't fail to the bare query, and leaves one that can't pass", () => {
  const source = [
    "expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();",
    "expect(await screen.findByText('Saved')).not.toBeNull();",
    "expect(screen.getByRole('alert')).toBeNull();",
  ];

  expect(fixed(RULE, source)).toBe(
    [
      "screen.getByRole('button', { name: 'Save' });",
      "await screen.findByText('Saved');",
      "expect(screen.getByRole('alert')).toBeNull();",
      "",
    ].join("\n"),
  );
});
