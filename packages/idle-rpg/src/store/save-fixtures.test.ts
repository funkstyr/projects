import { afterEach, describe, expect, test } from "vitest";

import { SKILL_IDS } from "../content/skills";
import type { SkillId } from "../content/skills";
import { emptySave } from "../engine/engine";
import type { Save } from "../engine/engine";
import beforeCombat from "./fixtures/before-combat.json";
import beforeDrops from "./fixtures/before-drops.json";
import beforeEquipment from "./fixtures/before-equipment.json";
import beforeRanged from "./fixtures/before-ranged.json";
import { createSaveStore, readMeta, readSave } from "./save-store";
import type { SaveMeta } from "./save-store";
import { fromSnapshot, parseSnapshot } from "./snapshot";

// Golden Saves, one per shape an older version wrote. Each was made by that version's
// own engine (a half hour of Chop oak, then where it had combat, a few minutes of a Fight
// still running) and accepted by its own parser. They're kept byte for byte: a Save a
// player already has must always restore. Never edit one; add a file for a new shape.
const FIXTURES = {
  "before-combat": beforeCombat,
  "before-drops": beforeDrops,
  "before-equipment": beforeEquipment,
  "before-ranged": beforeRanged,
};

const SAVE_ID = "6f1d2c3b-4a5e-4f60-8172-93a4b5c6d7e8";

afterEach(() => {
  localStorage.clear();
});

type Restored = { save: Save; meta: SaveMeta };

function restored(name: keyof typeof FIXTURES): Restored {
  const store = createSaveStore(name);

  // Sent as JSON text again, the way a stored or synced Save arrives.
  fromSnapshot(store, parseSnapshot(JSON.stringify(FIXTURES[name])));

  return { save: readSave(createSaveStore(name)), meta: readMeta(createSaveStore(name)) };
}

// Every Skill at 0 XP but those given: a Skill added since a Save was made starts at 0.
function xp(earned: Partial<Record<SkillId, number>>): Record<SkillId, number> {
  const all = { ...emptySave().xp };

  for (const id of SKILL_IDS) {
    all[id] = earned[id] ?? 0;
  }

  return all;
}

const chopping = {
  actionId: "chop-oak",
  startedAt: 1_780_000_000_000,
  lastSettledAt: 1_780_001_800_000,
};

const ratFight = (lastSettledAt: number) => ({
  mob: "field-rat",
  food: "cooked-shrimp",
  startedAt: 1_780_001_860_000,
  lastSettledAt,
});

describe("Saves from older versions restore", () => {
  // Before combat (#329): five Skills, Actions only, no drop seed, no equipment.
  test("before combat: its Skills and Action, a seed from its saveId, nothing worn", () => {
    expect(restored("before-combat")).toEqual({
      save: {
        xp: xp({ woodcutting: 3000 }),
        items: { "oak-log": 600 },
        activeAction: chopping,
        stopReason: null,
        lastSettledAt: 1_780_001_800_000,
        dropSeed: 440_083_562,
        dropCounter: 0,
        equipment: {},
      },
      meta: expect.objectContaining({ saveId: SAVE_ID, revision: 7 }),
    });
  });

  // Before drops (#333): a Fight, but no drop seed or counter yet.
  test("before drops: its running Fight, a seed from its saveId, no rolls yet", () => {
    expect(restored("before-drops").save).toEqual({
      xp: xp({ woodcutting: 3000, melee: 220, defence: 165, stamina: 165 }),
      items: { "cooked-shrimp": 345, "oak-log": 600 },
      activeAction: ratFight(1_780_002_157_006),
      stopReason: null,
      lastSettledAt: 1_780_002_157_006,
      dropSeed: 440_083_562,
      dropCounter: 0,
      equipment: {},
    });
  });

  // Before equipment (#334): drops rolled from its own seed and counter, no slots.
  test("before equipment: its seed, counter and drops, nothing worn", () => {
    expect(restored("before-equipment").save).toEqual({
      xp: xp({ woodcutting: 3000, melee: 220, defence: 165, stamina: 165 }),
      items: { bones: 55, "cooked-shrimp": 345, hide: 12, "oak-log": 600 },
      activeAction: ratFight(1_780_002_157_006),
      stopReason: null,
      lastSettledAt: 1_780_002_157_006,
      dropSeed: 0,
      dropCounter: 55,
      equipment: {},
    });
  });

  // Before Ranged (#351): Gear worn, a Fight without Ammunition, no Ranged Skill.
  test("before Ranged: its Gear stays worn and its Fight runs without Ammunition", () => {
    expect(restored("before-ranged").save).toEqual({
      xp: xp({ woodcutting: 3000, melee: 516, defence: 387, stamina: 387 }),
      items: {
        bones: 129,
        "bronze-helmet": 0,
        "bronze-sword": 0,
        "cooked-shrimp": 271,
        essence: 6,
        hide: 27,
        "oak-log": 600,
      },
      activeAction: ratFight(1_780_002_158_360),
      stopReason: null,
      lastSettledAt: 1_780_002_158_360,
      dropSeed: 0,
      dropCounter: 129,
      equipment: { head: "bronze-helmet", "main-hand": "bronze-sword" },
    });
  });
});
