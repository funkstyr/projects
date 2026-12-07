import { vi } from "vitest";

// The browser's idle callbacks, held until the test says the browser is idle. jsdom has no
// `requestIdleCallback`, and fake timers would stall Testing Library's `findBy*`.
export type IdleCallbacks = {
  // Runs the work queued so far.
  idle: () => void;
  // How much work is waiting.
  pending: () => number;
};

/** Stubs `requestIdleCallback` for one test; `vi.unstubAllGlobals()` restores it. */
export function stubIdleCallbacks(): IdleCallbacks {
  let work: Array<() => void> = [];

  vi.stubGlobal(
    "requestIdleCallback",
    vi.fn<(run: () => void) => number>((run) => work.push(run)),
  );
  vi.stubGlobal("cancelIdleCallback", vi.fn<(handle: number) => void>());

  return {
    idle: () => {
      const queued = work;

      work = [];

      for (const run of queued) {
        run();
      }
    },
    pending: () => work.length,
  };
}
