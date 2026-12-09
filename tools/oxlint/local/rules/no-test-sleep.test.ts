import { expect, test } from "bun:test";

import { reportedLines } from "./lint-fixture.ts";

const RULE = "no-test-sleep";

test("reports a promise a timer resolves, and the runtimes' sleeps", () => {
  const invalid = [
    "await new Promise((resolve) => setTimeout(resolve, 100));",
    "await new Promise((done) => { setTimeout(() => done(), 50); });",
    "const pause = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));",
    "await new Promise(function (resolve) { globalThis.setTimeout(() => { resolve(1); }, 10); });",
    "await Bun.sleep(100);",
    "Bun.sleepSync(100);",
    "await page.waitForTimeout(500);",
    'import { setTimeout as wait } from "node:timers/promises";',
    'import { scheduler } from "timers/promises";',
  ];

  expect(reportedLines(RULE, invalid)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("leaves timers that resolve nothing, a zero-delay yield, and waits for a condition, alone", () => {
  const valid = [
    "setTimeout(() => flag.set(true), 100);",
    "const id = setTimeout(tick, 1000); clearTimeout(id);",
    "await new Promise((resolve) => emitter.once('ready', resolve));",
    "await new Promise((resolve) => { queueMicrotask(resolve); });",
    "await new Promise((resolve) => { setTimeout(other, 10); resolve(1); });",
    "await vi.waitFor(() => expect(1).toBe(1));",
    "vi.advanceTimersByTime(1000);",
    "await sleepy.sleep(1);",
    "await new Promise((resolve) => setTimeout(resolve, 0));",
    "await new Promise((resolve) => { setTimeout(resolve); });",
  ];

  expect(reportedLines(RULE, valid)).toEqual([]);
});
