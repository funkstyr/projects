import { act, cleanup, waitFor, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { stubIdleCallbacks } from "./_idle-callbacks";
import type { IdleCallbacks } from "./_idle-callbacks";

let idle: IdleCallbacks["idle"];

let pending: IdleCallbacks["pending"];

// Each test starts from a fresh module graph, so the toaster hasn't loaded yet.
beforeEach(() => {
  vi.resetModules();
  ({ idle, pending } = stubIdleCallbacks());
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

  await waitFor(() => {
    expect(document.querySelector(REGION)).not.toBeNull();
  });
});

// The PWA's "Ready to use offline." can come before the browser is ever idle.
test("a toast loads the stack at once and still shows", async () => {
  const { IdleToaster } = await import("./idle-toaster");
  const { toast } = await import("./toast");

  render(<IdleToaster />);

  act(() => {
    toast.success("Ready to use offline.");
  });

  expect(await screen.findByText("Ready to use offline.", {})).toBeTruthy();
  expect(pending()).toBeGreaterThan(0);
});

test("a toast from before the stack mounted still shows", async () => {
  const { toast } = await import("./toast");

  act(() => {
    toast("New version available.");
  });

  const { IdleToaster } = await import("./idle-toaster");

  render(<IdleToaster />);

  expect(await screen.findByText("New version available.", {})).toBeTruthy();
});
