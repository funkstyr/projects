import { type } from "arktype";

import type { ActionId } from "../content/action";
import { AMMO_IDS } from "../content/ammunition";
import { isActionId } from "../content/catalog";
import { FOOD_IDS } from "../content/food";
import { EQUIPMENT_SLOTS, isGearFor } from "../content/gear";
import type { EquipmentSlot } from "../content/gear";
import { ITEM_IDS } from "../content/items";
import type { ItemId } from "../content/items";
import { MOB_IDS } from "../content/mobs";
import { SKILL_IDS } from "../content/skills";
import type { SkillId } from "../content/skills";
import type { ActiveAction, Save, StopReason } from "../engine/engine";

// The whole Save as one value: the unit a later sync sends and receives (ADR 0008),
// and the value the store seals.
export type SaveSnapshot = {
  format: 1;
  saveId: string;
  revision: number;
  lastSettledAt: number | null;
  skills: ReadonlyArray<{ id: SkillId; xp: number }>;
  items: ReadonlyArray<{ id: ItemId; count: number }>;
  activeAction: ActiveAction | null;
  stopReason: StopReason | null;
  // Absent from a snapshot made before drops existed; `withCurrentFields` fills them in.
  dropSeed?: number;
  dropCounter?: number;
  // Absent from a snapshot made before combat; `withCurrentFields` empties every slot.
  equipment?: ReadonlyArray<{ slot: EquipmentSlot; item: ItemId }>;
};

const itemId = type.enumerated(...ITEM_IDS);

const snapshotSchema = type({
  format: "1",
  saveId: "string.uuid",
  revision: "number.integer >= 0",
  lastSettledAt: "number | null",
  skills: type({ id: type.enumerated(...SKILL_IDS), xp: "number >= 0" }).array(),
  items: type({ id: itemId, count: "number.integer >= 0" }).array(),
  activeAction: type({
    actionId: type("string").narrow(
      (id, ctx): id is ActionId => isActionId(id) || ctx.mustBe("a known Action"),
    ),
    startedAt: "number",
    lastSettledAt: "number",
  })
    .or({
      mob: type.enumerated(...MOB_IDS),
      food: type.enumerated(...FOOD_IDS),
      // Absent from a Fight that fires none, and from every Fight made before Ranged.
      "ammo?": type.enumerated(...AMMO_IDS),
      startedAt: "number",
      lastSettledAt: "number",
    })
    .or("null"),
  stopReason: type({ kind: "'stopped'" }).or({ kind: "'out-of'", item: itemId }).or("null"),
  "dropSeed?": "0 <= number.integer < 4294967296",
  "dropCounter?": "number.integer >= 0",
  // Gear ids are generated from the Tiers, so each piece is checked against its slot by a guard.
  "equipment?": type({ slot: type.enumerated(...EQUIPMENT_SLOTS), item: itemId })
    .array()
    .narrow(
      (rows, ctx) =>
        (rows.every((row) => isGearFor(row.slot, row.item)) &&
          new Set(rows.map((row) => row.slot)).size === rows.length) ||
        ctx.mustBe("Gear, each in its own slot, at most one per slot"),
    ),
});

export function snapshotOf(save: Save, meta: { saveId: string; revision: number }): SaveSnapshot {
  return {
    format: 1,
    saveId: meta.saveId,
    revision: meta.revision,
    lastSettledAt: save.lastSettledAt,
    skills: SKILL_IDS.map((id) => ({ id, xp: save.xp[id] })),
    items: ITEM_IDS.flatMap((id) => {
      const count = save.items[id];

      return count === undefined ? [] : [{ id, count }];
    }),
    activeAction: save.activeAction,
    stopReason: save.stopReason,
    dropSeed: save.dropSeed,
    dropCounter: save.dropCounter,
    equipment: EQUIPMENT_SLOTS.flatMap((slot) => {
      const item = save.equipment[slot];

      return item === undefined ? [] : [{ slot, item }];
    }),
  };
}

// The snapshot with every field the current version keeps: a Skill added since it was
// made starts at 0 XP, and a Save from before drops gets the seed its saveId gives and no
// rolls yet, and one from before combat wears nothing. Lets a Save sealed by an older version
// match its rows.
export function withCurrentFields(snapshot: SaveSnapshot): SaveSnapshot {
  const xp = new Map(snapshot.skills.map((row) => [row.id, row.xp]));

  return {
    ...snapshot,
    skills: SKILL_IDS.map((id) => ({ id, xp: xp.get(id) ?? 0 })),
    dropSeed: snapshot.dropSeed ?? seedFromSaveId(snapshot.saveId),
    dropCounter: snapshot.dropCounter ?? 0,
    equipment: snapshot.equipment ?? [],
  };
}

// The drop seed of a Save made before drops: its saveId, itself random and made on the
// device, hashed to 32 bits (FNV-1a), so the Save keeps one seed across loads.
export function seedFromSaveId(saveId: string): number {
  let hash = 0x81_1c_9d_c5;

  for (let index = 0; index < saveId.length; index++) {
    hash = Math.imul(hash ^ saveId.charCodeAt(index), 0x01_00_01_93);
  }

  return hash >>> 0;
}

// A fresh Save's drop seed, made on the device.
export function newDropSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

const sealedSchema = type({ snapshot: snapshotSchema, seal: "string" });

// True when every value is one the game could have written (no NaN, negative
// counts, unknown Actions or wrong types).
export function isValidSnapshot(snapshot: SaveSnapshot): boolean {
  return !(snapshotSchema(snapshot) instanceof type.errors);
}

// Parses a snapshot from JSON text, validated whole. Throws on anything invalid.
export function parseSnapshotJson(json: string): SaveSnapshot {
  const snapshot = snapshotSchema(JSON.parse(json));

  if (snapshot instanceof type.errors) {
    throw new Error(`Invalid Save snapshot: ${snapshot.summary}`);
  }

  return snapshot;
}

// Parses a sealed copy ({ snapshot, seal }) from JSON text. Throws on anything invalid.
export function parseSealedJson(json: string): { snapshot: SaveSnapshot; seal: string } {
  const sealed = sealedSchema(JSON.parse(json));

  if (sealed instanceof type.errors) {
    throw new Error(`Invalid sealed Save: ${sealed.summary}`);
  }

  return sealed;
}
