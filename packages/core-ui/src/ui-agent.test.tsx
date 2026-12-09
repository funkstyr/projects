import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { Button } from "./button";
import type { createAgent } from "./ui-agent";
import { startUiAgent } from "./ui-agent";

declare global {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- augments the DOM's Window: only an interface merges
  interface Window {
    uiAgent?: ReturnType<typeof createAgent>;
  }
}

type RegisteredTool = { name: string };

type RegisterTool = (tool: RegisteredTool, options: { signal: AbortSignal }) => Promise<void>;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "modelContext");
  delete window.uiAgent;
});

// A browser's WebMCP `document.modelContext`, recording what's registered.
function fakeModelContext() {
  const registerTool = vi.fn<RegisterTool>(() => Promise.resolve());

  Object.defineProperty(document, "modelContext", { configurable: true, value: { registerTool } });

  return registerTool;
}

test("registers snapshot, query and act with the browser, and unregisters them on cleanup", () => {
  const registerTool = fakeModelContext();

  const stop = startUiAgent();

  const names = registerTool.mock.calls.map(([tool]) => tool.name);

  expect(names.toSorted()).toEqual(["act", "query", "snapshot"]);

  const signals = registerTool.mock.calls.map(([, options]) => options.signal);

  expect(signals.some((signal) => signal.aborted)).toBe(false);

  stop();

  expect(signals.every((signal) => signal.aborted)).toBe(true);
});

test("exposes one bridge on window only when asked", () => {
  const stopHidden = startUiAgent();

  expect(window.uiAgent).toBeUndefined();

  stopHidden();

  const stopFirst = startUiAgent({ exposeOnWindow: true });

  const first = window.uiAgent;

  stopFirst();

  const stopSecond = startUiAgent({ exposeOnWindow: true });

  expect(first).toBeDefined();
  expect(window.uiAgent).toBe(first);

  stopSecond();
});

test("the bridge refuses a step on a control that needs a person", async () => {
  const onClick = vi.fn<() => void>();

  render(
    <Button data-agent-confirm="Deletes the save" onClick={onClick}>
      Delete save
    </Button>,
  );

  const stop = startUiAgent({ exposeOnWindow: true });

  const result = await act(() =>
    window.uiAgent?.act({ steps: [{ ref: "Delete save", action: "press" }] }),
  );

  expect(result?.error).toBeDefined();
  expect(onClick).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Delete save" })).toBeTruthy();

  stop();
});
