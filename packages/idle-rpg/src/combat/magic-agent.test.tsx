import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createAgent } from "@projects/core-ui/ui-agent";

import { emptySave } from "../engine/engine";
import { IdleRpgApp } from "../idle-rpg-app";
import { xpForLevel } from "../progression/xp-curve";
import { createSaveStore, writeSave } from "../store/save-store";

const agent = createAgent();

// A novice with an oak staff kills a Field rat in 2857 ms, casting two runes, for 4 Magic XP.
const RAT_KILL_MS = 2857;
const RAT_MAGIC_XP = 4;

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

// The values the Ammunition picker offers.
function ammunitionOffered(): ReadonlyArray<unknown> {
  const items = entry("Ammunition")?.["items"];

  return Array.isArray(items) ? items.map((item: { value: unknown }) => item.value) : [];
}

async function press(ref: string) {
  const result = await agent.act({ steps: [{ ref, action: "press" }] });

  expect(result.error?.message).toBeUndefined();

  await advance(20);
}

async function openCombat(items: Record<string, number>, magicXp = 0) {
  const store = createSaveStore("idle-rpg-test-magic");

  writeSave(store, emptySave(), {
    ...emptySave(),
    xp: { ...emptySave().xp, magic: magicXp },
    items,
  });

  render(<IdleRpgApp store={store} />);

  await advance(20);

  await agent.act({ steps: [{ ref: "Skills", action: "setValue", args: ["combat"] }] });

  await advance(20);
}

test("an agent equips an oak staff, picks bronze runes, fights a Field rat and reads Magic rise", async () => {
  // One kill short of Magic Level 2, so a single kill shows the Level rise.
  await openCombat(
    { "oak-staff": 1, "bronze-runes": 10, "iron-runes": 4, "cooked-shrimp": 10 },
    xpForLevel(2) - RAT_MAGIC_XP,
  );

  await press("Equip Oak staff");

  const picked = await agent.act({
    steps: [{ ref: "Ammunition", action: "setValue", args: ["bronze-runes"] }],
  });

  expect(picked.error?.message).toBeUndefined();

  await advance(20);

  await press("Fight Field rat");

  expect(entry("Magic level")?.["value"]).toBe(1);

  await advance(RAT_KILL_MS);

  expect(entry("Magic level")?.["value"]).toBe(2);
  expect(entry("Melee level")?.["value"]).toBe(1);
  expect(entry("Active Action: Fight Field rat")).toBeDefined();
  expect(entry("Bronze runes in inventory")?.["value"]).toBe(8);
  expect(entry("Iron runes in inventory")?.["value"]).toBe(4);
});

test("the Ammunition picker offers only runes with a staff and only arrows with a bow", async () => {
  await openCombat({ "oak-staff": 1, "oak-bow": 1, "bronze-runes": 10, "bronze-arrows": 10 });

  await press("Equip Oak staff");

  expect(ammunitionOffered()).toHaveLength(7);
  expect(ammunitionOffered().every((value) => String(value).endsWith("-runes"))).toBe(true);

  await press("Equip Oak bow");

  expect(ammunitionOffered()).toHaveLength(7);
  expect(ammunitionOffered().every((value) => String(value).endsWith("-arrows"))).toBe(true);
});
