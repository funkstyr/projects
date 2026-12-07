import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { waitForLazy } from "@projects/config/lazy-load";
import { createAgent } from "@projects/core-ui/ui-agent";

import { seedMathRandom } from "./_test-utils";
import { RoyaltyWatch } from "./royalty-watch";

const agent = createAgent();

// Frozen timers and a seeded deal: no bot moves while the test reads the
// table, and the same table every run, so it (and the coverage it records) is
// the same on every machine.
beforeEach(() => {
  vi.useFakeTimers();
  seedMathRandom(1);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

test("watching deals a Game at once: four bot Seats, each named by position", () => {
  render(<RoyaltyWatch />);

  expect(screen.getByText("Game 1")).toBeTruthy();

  const seats = agent
    .snapshot()
    .filter((entry) => entry.component === "meter")
    .map((entry) => entry.label?.split(",")[0]);

  expect(seats).toEqual(["North", "East", "South", "West"]);
  expect(screen.getByRole("button", { name: /^Play log/ })).toBeTruthy();
});

test("the Table sits in the phone layout: a dock with only the ticker, the log beside", () => {
  const { container } = render(<RoyaltyWatch />);

  const dock = container.querySelector("[data-royalty-dock]");

  expect(container.querySelector("[data-royalty-table]")).not.toBeNull();
  expect(dock?.querySelector("[role=listbox]")).toBeNull();
  expect(dock?.querySelectorAll("button")).toHaveLength(1);
  expect(dock?.textContent).toMatch(/^Log/);
  expect(screen.getByRole("complementary")).toBeTruthy();
});

// The dock's ticker: the newest play, or "No plays yet" on an empty log.
const ticker = () => screen.getByRole("button", { name: /^Log\b/ });

test("Restart is a Game action and deals a new watch session", async () => {
  render(<RoyaltyWatch />);

  expect(screen.queryByRole("button", { name: "Restart" })).toBeNull();

  // The bots play on: a session that has moves to throw away. Each move re-arms the next bot's
  // timer from an effect, so time moves in steps that let React commit between them.
  for (let step = 0; step < 20; step += 1) {
    act(() => {
      vi.advanceTimersByTime(500);
    });
  }

  expect(ticker().textContent).not.toMatch(/No plays yet/);

  fireEvent.click(screen.getByRole("button", { name: "Game actions" }));

  // The menu's code loads on the first press (`waitForLazy` is `vi.waitFor`, which moves the fake clock as it polls).
  const restart = await waitForLazy(() => screen.getByRole("menuitem", { name: "Restart" }));

  fireEvent.click(restart);

  // A new deal: the log starts over at Game 1.
  expect(ticker().textContent).toMatch(/No plays yet/);
  expect(screen.getByText("Game 1")).toBeTruthy();
});

test("?sim swaps the table for the simulation panel", () => {
  window.history.replaceState(null, "", "/?sim=1");

  render(<RoyaltyWatch />);

  expect(screen.queryByText("Royalty — Watch")).toBeNull();
});
