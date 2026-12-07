import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { Button } from "./button";
import type { createAgent } from "./ui-agent";
import { startUiAgentWhenIdle } from "./ui-agent-when-idle";

// A fresh module graph loads slowly under coverage instrumentation.
const LOAD = { timeout: 4000 };

declare global {
  interface Window {
    uiAgent?: ReturnType<typeof createAgent>;
  }
}

// Work waiting for the browser to be idle; `idle()` runs it.
let idleWork: Array<() => void> = [];

function idle() {
  const work = idleWork;

  idleWork = [];

  for (const run of work) {
    run();
  }
}

beforeEach(() => {
  idleWork = [];
  vi.stubGlobal(
    "requestIdleCallback",
    vi.fn<(run: () => void) => number>((run) => idleWork.push(run)),
  );
  vi.stubGlobal("cancelIdleCallback", vi.fn<(handle: number) => void>());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete window.uiAgent;
});

test("the bridge waits for the browser to be idle", () => {
  const stop = startUiAgentWhenIdle({ exposeOnWindow: true });

  expect(window.uiAgent).toBeUndefined();

  stop();
});

// ui-sdk's bridge finds the components already on the page when it's created, so starting it
// after the first paint loses nothing.
test("once started, it operates controls that rendered before it", async () => {
  const onClick = vi.fn<() => void>();

  render(<Button onClick={onClick}>Restart</Button>);

  const stop = startUiAgentWhenIdle({ exposeOnWindow: true });

  idle();

  await vi.waitFor(() => {
    expect(window.uiAgent).toBeDefined();
  }, LOAD);

  const result = await act(() =>
    window.uiAgent?.act({ steps: [{ ref: "Restart", action: "press" }] }),
  );

  expect(result?.error).toBeUndefined();
  expect(onClick).toHaveBeenCalledOnce();

  stop();
});

test("stopped before the browser is idle, it never starts", async () => {
  const stop = startUiAgentWhenIdle({ exposeOnWindow: true });

  stop();
  idle();

  await import("./ui-agent");
  await Promise.resolve();

  expect(window.uiAgent).toBeUndefined();
});
