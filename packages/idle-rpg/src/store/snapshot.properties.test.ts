import {
  array,
  assert,
  boolean,
  constant,
  constantFrom,
  double,
  integer,
  nat,
  oneof,
  option,
  property,
  record,
  tuple,
  uuid,
} from "fast-check";
import type { Arbitrary } from "fast-check";
import { afterEach, expect, test } from "vitest";

import { AMMO_IDS } from "../content/ammunition";
import { ACTIONS } from "../content/catalog";
import { FOOD_IDS } from "../content/food";
import { EQUIPMENT_SLOTS, isGearFor } from "../content/gear";
import type { EquipmentSlot } from "../content/gear";
import { ITEM_IDS } from "../content/items";
import type { ItemId } from "../content/items";
import { MOB_IDS } from "../content/mobs";
import { SKILL_IDS } from "../content/skills";
import { emptySave } from "../engine/engine";
import type { ActiveAction, Save, StopReason } from "../engine/engine";
import { snapshotOf } from "./save-schema";
import { createSaveStore, readMeta, readSave } from "./save-store";
import { fromSnapshot, parseSnapshot } from "./snapshot";

// Any Save the game could hold, snapshotted, sent as JSON and restored into a fresh
// store, comes back equal: nothing the store keeps is lost or changed on the way.

const RUNS = 60;

afterEach(() => {
  localStorage.clear();
});

// `+ 0` turns -0 into 0: JSON has no -0, and the game never stores one.
const amount = double({ min: 0, max: 1e12, noNaN: true }).map((value) => value + 0);
const time = integer({ min: 0, max: 4_102_444_800_000 });
const item = constantFrom(...ITEM_IDS);

// Each Skill's XP, in SKILL_IDS order.
function xpFrom(values: ReadonlyArray<number>): Save["xp"] {
  const all = { ...emptySave().xp };

  for (const [index, id] of SKILL_IDS.entries()) {
    all[id] = values[index] ?? 0;
  }

  return all;
}

const xp = tuple(...SKILL_IDS.map(() => amount)).map(xpFrom);

const items = array(tuple(item, nat()), { maxLength: 12 }).map((rows): Save["items"] => {
  const held: Partial<Record<ItemId, number>> = {};

  for (const [id, count] of rows) {
    held[id] = count;
  }

  return held;
});

const activeAction: Arbitrary<ActiveAction | null> = oneof<Array<Arbitrary<ActiveAction | null>>>(
  constant(null),
  record({
    actionId: constantFrom(...ACTIONS.map((action) => action.id)),
    startedAt: time,
    lastSettledAt: time,
  }),
  tuple(
    constantFrom(...MOB_IDS),
    constantFrom(...FOOD_IDS),
    option(constantFrom(...AMMO_IDS), { nil: undefined }),
    time,
    time,
  ).map(([mob, food, ammo, startedAt, lastSettledAt]): ActiveAction =>
    ammo === undefined
      ? { mob, food, startedAt, lastSettledAt }
      : { mob, food, ammo, startedAt, lastSettledAt },
  ),
);

const stopReason: Arbitrary<StopReason | null> = oneof<Array<Arbitrary<StopReason | null>>>(
  constant(null),
  constant<StopReason>({ kind: "stopped" }),
  item.map((id): StopReason => ({ kind: "out-of", item: id })),
);

// Each slot empty or holding Gear made for it.
const equipment = tuple(
  ...EQUIPMENT_SLOTS.map((slot) =>
    tuple(boolean(), constantFrom(...ITEM_IDS.filter((id) => isGearFor(slot, id)))),
  ),
).map((slots): Save["equipment"] => {
  const worn: Partial<Record<EquipmentSlot, ItemId>> = {};

  for (const [index, [filled, gear]] of slots.entries()) {
    const slot = EQUIPMENT_SLOTS[index];

    if (filled && slot !== undefined) {
      worn[slot] = gear;
    }
  }

  return worn;
});

const save: Arbitrary<Save> = record({
  xp,
  items,
  activeAction,
  stopReason,
  lastSettledAt: option(time, { nil: null }),
  dropSeed: integer({ min: 0, max: 4_294_967_295 }),
  dropCounter: nat(),
  equipment,
});

const meta = record({ saveId: uuid({ version: 4 }), revision: nat() });

let stores = 0;

test("any Save survives snapshot → JSON → restore unchanged", () => {
  assert(
    property(save, meta, (value, savedMeta) => {
      const name = `roundtrip-${(stores += 1)}`;

      fromSnapshot(
        createSaveStore(name),
        parseSnapshot(JSON.stringify(snapshotOf(value, savedMeta))),
      );

      expect(readSave(createSaveStore(name))).toEqual(value);
      expect(readMeta(createSaveStore(name))).toEqual(expect.objectContaining(savedMeta));
      localStorage.clear();
    }),
    { numRuns: RUNS },
  );
});
