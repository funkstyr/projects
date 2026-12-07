import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// A fresh module graph loads slowly under coverage instrumentation.
const LOAD = { timeout: 4000 };

// Work waiting for the browser to be idle; `idle()` runs it.
let idleWork: Array<() => void> = [];

function idle() {
  const work = idleWork;

  idleWork = [];

  for (const run of work) {
    run();
  }
}

// Each test starts from a fresh module graph, so the toaster hasn't loaded yet.
beforeEach(() => {
  vi.resetModules();
  idleWork = [];
  vi.stubGlobal(
    "requestIdleCallback",
    vi.fn<(run: () => void) => number>((run) => idleWork.push(run)),
  );
  vi.stubGlobal("cancelIdleCallback", vi.fn<(handle: number) => void>());
});

afterEach(async () => {
  const { toast } = await import("./toast");

  act(() => {
    toast.dismiss();
  });
  cleanup();
  vi.unstubAllGlobals();
});

const REGION = '[data-slot="toast-region"]';

test("draws nothing until the browser is idle, then the toast stack", async () => {
  const { IdleToaster } = await import("./idle-toaster");

  render(<IdleToaster />);

  expect(document.querySelector(REGION)).toBeNull();

  act(idle);

  await vi.waitFor(() => {
    expect(document.querySelector(REGION)).not.toBeNull();
  }, LOAD);
});

// The PWA's "Ready to use offline." can come before the browser is ever idle.
test("a toast loads the stack at once and still shows", async () => {
  const { IdleToaster } = await import("./idle-toaster");
  const { toast } = await import("./toast");

  render(<IdleToaster />);

  act(() => {
    toast.success("Ready to use offline.");
  });

  expect(await screen.findByText("Ready to use offline.", {}, LOAD)).toBeTruthy();
  expect(idleWork.length).toBeGreaterThan(0);
});

test("a toast from before the stack mounted still shows", async () => {
  const { toast } = await import("./toast");

  act(() => {
    toast("New version available.");
  });

  const { IdleToaster } = await import("./idle-toaster");

  render(<IdleToaster />);

  expect(await screen.findByText("New version available.", {}, LOAD)).toBeTruthy();
});
