import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import type { Action } from "../content/action";
import { getAction } from "../content/catalog";
import type { StartRefusal } from "../engine/engine";
import { ActionCard } from "./action-card";

const LOCKED = getAction("smith-bronze-pickaxe");
const LEVEL_6: StartRefusal = { kind: "level", level: 6 };
const NOTHING_HELD = {};
const SEVEN_BARS = { "bronze-bar": 7 };

afterEach(() => {
  cleanup();
});

test("a locked Action card shows its Level Requirement and won't start", () => {
  const onStart = vi.fn<(action: Action) => void>();

  render(
    <ActionCard
      action={LOCKED}
      running={false}
      intervalMs={LOCKED.intervalMs}
      refusal={LEVEL_6}
      items={NOTHING_HELD}
      folded={false}
      onStart={onStart}
    />,
  );

  const start = screen.getByRole("button", { name: "Start Smith bronze pickaxe" });

  start.click();

  expect(screen.getByText("Locked until Level 6")).toBeDefined();
  expect(screen.getByText("Lv 6")).toBeDefined();
  expect(start.getAttribute("aria-disabled")).toBe("true");
  expect(onStart).not.toHaveBeenCalled();
});

test("an unlocked Action card starts its Action", () => {
  const onStart = vi.fn<(action: Action) => void>();

  render(
    <ActionCard
      action={LOCKED}
      running={false}
      intervalMs={LOCKED.intervalMs}
      refusal={null}
      items={NOTHING_HELD}
      folded={false}
      onStart={onStart}
    />,
  );

  screen.getByRole("button", { name: "Start Smith bronze pickaxe" }).click();

  expect(onStart).toHaveBeenCalledWith(LOCKED);
});

test("an Action card says how many of each input the player holds", () => {
  render(
    <ActionCard
      action={LOCKED}
      running={false}
      intervalMs={LOCKED.intervalMs}
      refusal={null}
      items={SEVEN_BARS}
      folded={false}
      onStart={vi.fn<(action: Action) => void>()}
    />,
  );

  expect(screen.getByText("(7 held)")).toBeDefined();
});

test("a folded locked Action card keeps its Start and Level but drops the recipe", () => {
  render(
    <ActionCard
      action={LOCKED}
      running={false}
      intervalMs={LOCKED.intervalMs}
      refusal={LEVEL_6}
      items={SEVEN_BARS}
      folded
      onStart={vi.fn<(action: Action) => void>()}
    />,
  );

  const start = screen.getByRole("button", { name: "Start Smith bronze pickaxe" });

  expect(start.getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByText("Lv 6")).toBeDefined();
  expect(screen.getByText("Locked until Level 6")).toBeDefined();
  expect(screen.queryByText("(7 held)")).toBeNull();
});
