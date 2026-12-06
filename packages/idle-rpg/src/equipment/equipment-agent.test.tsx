import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createAgent } from "@projects/core-ui/ui-agent";

import { emptySave } from "../engine/engine";
import type { Save } from "../engine/engine";
import { IdleRpgApp } from "../idle-rpg-app";
import { createSaveStore, writeSave } from "../store/save-store";

const agent = createAgent();

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function entry(label: string) {
  return agent.snapshot().find((e) => !e.offPage && e.label === label);
}

// The app on the Combat tab, from a Save holding these Items.
async function openCombat(name: string, items: Save["items"]): Promise<void> {
  const store = createSaveStore(name);

  writeSave(store, emptySave(), { ...emptySave(), items });

  render(<IdleRpgApp store={store} />);

  await advance(20);

  const opened = await agent.act({
    steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }],
  });

  expect(opened.error?.message).toBeUndefined();

  await advance(20);
}

// The text a button's aria-describedby points at: why it is refused.
function description(element: HTMLElement): string | null {
  const id = element.getAttribute("aria-describedby");

  return id === null ? null : (document.getElementById(id)?.textContent ?? null);
}

const slot = (name: string) => screen.getByRole("article", { name });

test("an agent equips a bronze sword: it shows in the main hand and its stack drops by one", async () => {
  await openCombat("idle-rpg-test-equip", { "bronze-sword": 2 });

  expect(within(slot("Main hand")).getByText("Empty")).toBeDefined();

  const equipped = await agent.act({ steps: [{ ref: "Equip Bronze sword", action: "press" }] });

  expect(equipped.error?.message).toBeUndefined();

  await advance(20);

  expect(entry("Unequip Bronze sword")).toBeDefined();
  expect(within(slot("Main hand")).getByText("Bronze sword")).toBeDefined();
  expect(within(slot("Main hand")).getByText("Power 4")).toBeDefined();
  expect(entry("Bronze sword in inventory")?.["value"]).toBe(1);
});

test("unequipping puts the piece back on its stack and empties the slot", async () => {
  await openCombat("idle-rpg-test-unequip", { "bronze-helmet": 1 });

  await agent.act({ steps: [{ ref: "Equip Bronze helmet", action: "press" }] });

  await advance(20);

  const removed = await agent.act({ steps: [{ ref: "Unequip Bronze helmet", action: "press" }] });

  expect(removed.error?.message).toBeUndefined();

  await advance(20);

  expect(within(slot("Head")).getByText("Empty")).toBeDefined();
  expect(entry("Bronze helmet in inventory")?.["value"]).toBe(1);
});

test("Gear above the player's Level is refused, focusable, with what it needs", async () => {
  await openCombat("idle-rpg-test-equip-refused", { "iron-sword": 1, "iron-shield": 1 });

  const sword = screen.getByRole("button", { name: "Equip Iron sword" });

  expect(sword.getAttribute("aria-disabled")).toBe("true");
  expect(description(sword)).toBe("Needs Melee 15");
  expect(description(screen.getByRole("button", { name: "Equip Iron shield" }))).toBe(
    "Needs Defence 15",
  );

  expect(within(slot("Off hand")).getByText("Armour 6")).toBeDefined();
});

// A bronze sword is what keeps a Hedge goblin from being Too Strong at Level 1.
test("while a Fight needs the worn sword, Unequip is refused, focusable, with the reason", async () => {
  await openCombat("idle-rpg-test-unequip-refused", { "bronze-sword": 1, "cooked-shrimp": 20 });

  await agent.act({ steps: [{ ref: "Equip Bronze sword", action: "press" }] });

  await advance(20);

  await agent.act({ steps: [{ ref: "Fight Hedge goblin", action: "press" }] });

  await advance(20);

  const unequip = screen.getByRole("button", { name: "Unequip Bronze sword" });

  expect(unequip.getAttribute("aria-disabled")).toBe("true");
  expect(description(unequip)).toBe("The running Fight would be too strong");
});

test("the Equipment section has a card for each of the 12 Equipment Slots", async () => {
  await openCombat("idle-rpg-test-twelve-slots", {});

  const names = [
    "Main hand",
    "Off hand",
    "Head",
    "Shoulders",
    "Chest",
    "Wrists",
    "Legs",
    "Boots",
    "Neck",
    "Ring one",
    "Ring two",
    "Trinket",
  ];

  for (const name of names) {
    expect(within(slot(name)).getByText("Empty")).toBeDefined();
  }
});

test("an agent equips smithed boots, and a dagger fills the off hand with its Power", async () => {
  await openCombat("idle-rpg-test-boots", { "bronze-boots": 1, "bronze-dagger": 1 });

  const booted = await agent.act({ steps: [{ ref: "Equip Bronze boots", action: "press" }] });

  expect(booted.error?.message).toBeUndefined();

  await advance(20);

  expect(entry("Unequip Bronze boots")).toBeDefined();
  expect(within(slot("Boots")).getByText("Armour 2")).toBeDefined();

  await agent.act({ steps: [{ ref: "Equip Bronze dagger", action: "press" }] });

  await advance(20);

  expect(within(slot("Off hand")).getByText("Bronze dagger")).toBeDefined();
  expect(within(slot("Off hand")).getByText("Power 2")).toBeDefined();
});

test("an agent equips two rings and an amulet, and sees each in its slot card", async () => {
  await openCombat("idle-rpg-test-jewellery", { "silver-ring": 2, "silver-amulet": 1 });

  await press("Equip Silver ring in Ring one");

  await press("Equip Silver ring in Ring two");

  await press("Equip Silver amulet");

  expect(within(slot("Ring one")).getByText("Silver ring")).toBeDefined();
  expect(within(slot("Ring two")).getByText("Silver ring")).toBeDefined();
  expect(within(slot("Neck")).getByText("Silver amulet")).toBeDefined();
  expect(within(slot("Neck")).getByText("Power 2")).toBeDefined();
  expect(entry("Silver ring in inventory")).toBeUndefined();
});

async function press(ref: string): Promise<void> {
  const result = await agent.act({ steps: [{ ref, action: "press" }] });

  expect(result.error?.message).toBeUndefined();

  await advance(20);
}
