import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { whenIdle } from "./when-idle";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type IdleCallback = (callback: () => void, options: { timeout: number }) => number;

test("runs once the browser is idle, waiting at most the timeout", () => {
  const requestIdleCallback = vi.fn<IdleCallback>(() => 7);

  vi.stubGlobal("requestIdleCallback", requestIdleCallback);
  vi.stubGlobal("cancelIdleCallback", vi.fn<(handle: number) => void>());

  const callback = vi.fn<() => void>();

  whenIdle(callback);

  expect(callback).not.toHaveBeenCalled();
  expect(requestIdleCallback).toHaveBeenCalledWith(callback, { timeout: 2000 });
});

test("cancelling before the browser is idle means it never runs", () => {
  const cancelIdleCallback = vi.fn<(handle: number) => void>();

  vi.stubGlobal(
    "requestIdleCallback",
    vi.fn<IdleCallback>(() => 7),
  );
  vi.stubGlobal("cancelIdleCallback", cancelIdleCallback);

  whenIdle(() => {})();

  expect(cancelIdleCallback).toHaveBeenCalledWith(7);
});

// Safari has no requestIdleCallback, and neither has jsdom.
test("without requestIdleCallback it runs soon after, unless cancelled", () => {
  expect("requestIdleCallback" in globalThis).toBe(false);

  const ran = vi.fn<() => void>();
  const cancelled = vi.fn<() => void>();

  whenIdle(ran);
  whenIdle(cancelled)();

  expect(ran).not.toHaveBeenCalled();

  vi.advanceTimersByTime(1000);

  expect(ran).toHaveBeenCalledOnce();
  expect(cancelled).not.toHaveBeenCalled();
});
