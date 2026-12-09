import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { defaultSetConfig } from "../schemas";
import type { TimerAppNavigate, TimerKind } from "../timer-app";
import { createSet } from "../timer-store";
import { ListView } from "./list-view";

afterEach(cleanup);

async function renderList(kind: TimerKind) {
  const onNavigate = vi.fn<TimerAppNavigate>();

  render(<ListView kind={kind} onNavigate={onNavigate} />);

  await act(async () => {
    await new Promise((resolve) => {
      // oxlint-disable-next-line local/no-test-sleep -- lets ui-sdk's parts finish registering after render, inside act; nothing signals when that's done
      setTimeout(resolve, 20);
    });
  });

  return onNavigate;
}

test("with no workouts, the empty state walks through set → workout → start", async () => {
  await renderList("workout");

  const steps = screen.getByRole("list", { name: "How it works" });

  screen.getByText("No workouts yet");
  expect(steps.textContent).toBe("1Create a set2Build a workout3Press start");
});

test("with no sets, the empty state explains what a set is and offers Create set", async () => {
  const onNavigate = await renderList("set");

  screen.getByText("No saved sets yet");

  fireEvent.click(screen.getByRole("button", { name: "Create set" }));

  expect(onNavigate).toHaveBeenCalledWith({ view: "edit", kind: "set", id: null });
});

test("a saved set shows a labelled summary and a Start button named for it", async () => {
  createSet({ name: "Tabata", config: { ...defaultSetConfig(), rounds: 8, activeSec: 20 } });

  const onNavigate = await renderList("set");

  const start = screen.getByRole("button", { name: "Start Tabata" });

  expect(start.textContent).toBe("Start");
  screen.getByText(/8 rounds · 0:20 active \/ \d+:\d\d rest/);

  fireEvent.click(start);

  expect(onNavigate).toHaveBeenCalledWith(expect.objectContaining({ view: "run", kind: "set" }));
});
