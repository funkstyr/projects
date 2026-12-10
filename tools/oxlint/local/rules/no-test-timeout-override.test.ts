import { expect, test } from "bun:test";

import { reportedLines } from "./lint-fixture.ts";

const RULE = "no-test-timeout-override";

test("reports a timeout given to a test, suite or hook", () => {
  const invalid = [
    "test('a', () => {}, 30_000);",
    "it('b', async () => {}, 5000);",
    "describe('c', () => {}, 1000);",
    "beforeAll(() => {}, 30_000);",
    "afterEach(async () => {}, TIMEOUT);",
    "test('d', { timeout: 10_000 }, () => {});",
    "test.each([1])('e %i', () => {}, 2000);",
    "it.concurrent('f', () => {}, 2000);",
  ];

  expect(reportedLines(RULE, invalid)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

test("reports a changed default timeout", () => {
  const invalid = [
    "vi.setConfig({ testTimeout: 30_000 });",
    "vi.setConfig({ hookTimeout: 30_000 });",
    "setDefaultTimeout(30_000);",
    "jest.setTimeout(30_000);",
    "test.setTimeout(90_000);",
  ];

  expect(reportedLines(RULE, invalid)).toEqual([1, 2, 3, 4, 5]);
});

test("leaves tests on the runner's timeout, and other timeouts, alone", () => {
  const valid = [
    "test('a', () => {});",
    "it('b', async () => {});",
    "test('c', { retry: 0 }, () => {});",
    "beforeAll(() => {});",
    "test.each([1])('d %i', () => {});",
    "vi.setConfig({ restoreMocks: true });",
    "await waitFor(() => {}, { timeout: 2000 });",
    "await expect.poll(() => 1, { timeout: 2000 }).toBe(1);",
    "setTimeout(() => {}, 0);",
    "track('e', () => {}, 30_000);",
  ];

  expect(reportedLines(RULE, valid)).toEqual([]);
});

test("reports a timeout after a callback passed by name", () => {
  const invalid = [
    'it("slow", run, 30_000);',
    "beforeAll(setup, LIMITS.startup);",
    'test("slow", { retry: 2 }, run, 20_000);',
    'describe("suite", body, 10_000);',
  ];

  expect(reportedLines(RULE, invalid)).toEqual([1, 2, 3, 4]);
});

test("leaves a callback passed by name on the runner's timeout alone", () => {
  const valid = ['it("fast", run);', "beforeAll(setup);", 'test("retried", { retry: 2 }, run);'];

  expect(reportedLines(RULE, valid)).toEqual([]);
});
