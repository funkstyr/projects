import { combatStats } from "../combat/combat-stats";
import { rollDrops } from "../combat/drop-roll";
import type { DropTable } from "../combat/drop-roll";
import { fightPlan } from "../combat/fight-math";
import type { FightPlan } from "../combat/fight-math";
import { killXp } from "../combat/kill-xp";
import type { Action, ActionId, ItemStack } from "../content/action";
import { firesIn } from "../content/ammunition";
import type { AmmoId } from "../content/ammunition";
import { getAction } from "../content/catalog";
import { FOOD_HEAL } from "../content/food";
import type { FoodId } from "../content/food";
import type { EquipmentSlot } from "../content/gear";
import type { ItemId } from "../content/items";
import { getMob } from "../content/mobs";
import type { MobId } from "../content/mobs";
import type { SkillId } from "../content/skills";
import { bestTool } from "../content/tools";
import { levelForXp, MAX_LEVEL, xpForLevel } from "../progression/xp-curve";
import { positive } from "./postcondition";

type Running = { startedAt: number; lastSettledAt: number };

// A Skill's own Action running.
type ActiveSkillAction = Running & { actionId: ActionId };

// A Fight running: one Mob, killed over and over, eating one Food and, in Ranged, burning one
// Ammunition. A Fight with no `ammo` (every Fight from before Ranged) fires none.
export type ActiveFight = Running & { mob: MobId; food: FoodId; ammo?: AmmoId };

export type ActiveAction = ActiveSkillAction | ActiveFight;

// Why the last Active Action ended: the player stopped it, or an input ran out.
export type StopReason = { kind: "stopped" } | { kind: "out-of"; item: ItemId };

// Why an Action can't start: the Skill's Level is too low, or an input is short.
export type StartRefusal =
  | { kind: "level"; level: number }
  | { kind: "inputs"; item: ItemId }
  | { kind: "too-strong" }
  | { kind: "no-ammunition" };

export type Save = {
  xp: Readonly<Record<SkillId, number>>;
  items: Readonly<Partial<Record<ItemId, number>>>;
  activeAction: ActiveAction | null;
  stopReason: StopReason | null;
  // When Completions were last credited; null until the first one.
  lastSettledAt: number | null;
  // Drop Table rolls come from this seed and counter (ADR 0014): the counter
  // advances once per kill, so a batch split anywhere rolls the same drops.
  dropSeed: number;
  dropCounter: number;
  // The Gear worn in each Equipment Slot; an empty slot has no key.
  equipment: Readonly<Partial<Record<EquipmentSlot, ItemId>>>;
};

export type SettleResult = {
  save: Save;
  completions: number;
};

// The most elapsed time a single settle will credit.
export const OFFLINE_CAP_MS: number = 7 * 24 * 60 * 60 * 1000;

const NO_XP: Readonly<Record<SkillId, number>> = {
  mining: 0,
  smithing: 0,
  fishing: 0,
  cooking: 0,
  woodcutting: 0,
  fletching: 0,
  enchanting: 0,
  jewelcrafting: 0,
  melee: 0,
  ranged: 0,
  magic: 0,
  defence: 0,
  stamina: 0,
};

export function emptySave(): Save {
  return {
    xp: NO_XP,
    items: {},
    activeAction: null,
    stopReason: null,
    lastSettledAt: null,
    dropSeed: 0,
    dropCounter: 0,
    equipment: {},
  };
}

export function startRefusal(save: Save, action: Action): StartRefusal | null {
  if (levelForXp(save.xp[action.skill]) < action.levelRequirement) {
    return { kind: "level", level: action.levelRequirement };
  }

  const short = shortInput(save.items, action.inputs);

  return short === null ? null : { kind: "inputs", item: short };
}

export function isFight(active: ActiveAction): active is ActiveFight {
  return "mob" in active;
}

// True when this Fight, with this Food and Ammunition, is the Active Action.
export function isRunningFight(
  active: ActiveAction | null,
  mob: MobId,
  food: FoodId,
  ammo: AmmoId | null = null,
): boolean {
  return (
    active !== null &&
    isFight(active) &&
    active.mob === mob &&
    active.food === food &&
    (active.ammo ?? null) === ammo
  );
}

// A Fight has no Level Requirement: it is refused when one kill would cost more than full
// health (Too Strong), when the main hand needs Ammunition and none is picked for its style,
// or when the Food or Ammunition held won't last one kill.
export function startRefusalForFight(
  save: Save,
  mob: MobId,
  food: FoodId,
  ammo: AmmoId | null = null,
): StartRefusal | null {
  const stats = combatStats(save);
  const plan = fightPlan(stats, getMob(mob), FOOD_HEAL[food]);

  if (plan.tooStrong) {
    return { kind: "too-strong" };
  }

  if (plan.ammoPerKill > 0 && (ammo === null || !firesIn(ammo, stats.style))) {
    return { kind: "no-ammunition" };
  }

  if ((save.items[food] ?? 0) < plan.foodPerKill) {
    return { kind: "inputs", item: food };
  }

  return ammo !== null && (save.items[ammo] ?? 0) < plan.ammoPerKill
    ? { kind: "inputs", item: ammo }
    : null;
}

// Starts a Fight; `ammo` is the Ammunition a Ranged Fight burns, null for Melee.
export function startFight(
  save: Save,
  mob: MobId,
  food: FoodId,
  now: number,
  ammo: AmmoId | null = null,
): Save {
  if (isRunningFight(save.activeAction, mob, food, ammo)) {
    return save;
  }

  const settled = stopAction(save, now);

  if (startRefusalForFight(settled, mob, food, ammo) !== null) {
    return save;
  }

  const fight = ammo === null ? { mob, food } : { mob, food, ammo };

  return {
    ...settled,
    activeAction: { ...fight, startedAt: now, lastSettledAt: now },
    stopReason: null,
  };
}

export function startAction(save: Save, actionId: ActionId, now: number): Save {
  const active = save.activeAction;

  if (active !== null && !isFight(active) && active.actionId === actionId) {
    return save;
  }

  const settled = stopAction(save, now);

  if (startRefusal(settled, getAction(actionId)) !== null) {
    return save;
  }

  return {
    ...settled,
    activeAction: { actionId, startedAt: now, lastSettledAt: now },
    stopReason: null,
  };
}

export function stopAction(save: Save, now: number): Save {
  if (save.activeAction === null) {
    return save;
  }

  const settled = settle(save, now).save;

  if (settled.activeAction === null) {
    return settled;
  }

  return { ...settled, activeAction: null, stopReason: { kind: "stopped" } };
}

// Credits every Completion that is both due by `now` and paid for, one by one,
// and ends the Active Action the moment it can't pay for the next one. Elapsed
// time is capped at the Offline Cap; anything older is dropped, not deferred.
export function settle(save: Save, now: number): SettleResult {
  const active = save.activeAction;

  if (active === null) {
    return { save, completions: 0 };
  }

  // Credited in segments: a Level-up can change a Fight's time to kill and Food per kill,
  // so the plan is worked out again after each one. One long batch then credits exactly
  // what many short ones would (ADR 0014); an Action's plan never changes with Levels.
  const from = Math.max(active.lastSettledAt, now - OFFLINE_CAP_MS);

  let plan = completionPlan(save, active);
  let { xp, items, dropCounter } = save;
  let creditedTo = from;
  let completions = 0;

  for (;;) {
    const due = Math.max(Math.floor((now - creditedTo) / plan.intervalMs), 0);
    const credited = Math.min(due, affordable(items, plan.inputs), untilLevelUp(xp, plan.xp));

    if (credited === 0) {
      break;
    }

    items = addStacks(addStacks(items, plan.inputs, -credited), plan.outputs, credited);

    if (plan.dropTable !== null) {
      // Tallied first and added once: a 7-day batch can hold half a million kills.
      const dropped = new Map<ItemId, number>();

      for (let kill = 0; kill < credited; kill++) {
        const roll = rollDrops(save.dropSeed, dropCounter, plan.dropTable);

        for (const drop of roll.drops) {
          dropped.set(drop.item, (dropped.get(drop.item) ?? 0) + drop.count);
        }

        dropCounter = roll.counter;
      }

      items = addStacks(
        items,
        Array.from(dropped, ([item, count]) => ({ item, count })),
        1,
      );
    }

    xp = addXp(xp, plan.xp, credited);
    creditedTo += credited * plan.intervalMs;
    completions += credited;

    plan = completionPlan({ ...save, xp, items, dropCounter }, active);
  }

  const short = shortInput(items, plan.inputs);

  if (completions === 0 && short === null) {
    return { save, completions: 0 };
  }

  return {
    save: {
      xp,
      items,
      activeAction: short === null ? { ...active, lastSettledAt: creditedTo } : null,
      stopReason: short === null ? save.stopReason : { kind: "out-of", item: short },
      lastSettledAt: completions > 0 ? creditedTo : save.lastSettledAt,
      dropSeed: save.dropSeed,
      dropCounter,
      equipment: save.equipment,
    },
    completions,
  };
}

// What one Completion of the Active Action takes and grants, for this Save.
type CompletionPlan = {
  intervalMs: number;
  inputs: ReadonlyArray<ItemStack>;
  outputs: ReadonlyArray<ItemStack>;
  xp: ReadonlyArray<{ skill: SkillId; xp: number }>;
  // Rolled once per Completion; only a Fight has one, so gathering and crafting never roll.
  dropTable: DropTable | null;
};

function completionPlan(save: Save, active: ActiveAction): CompletionPlan {
  if (isFight(active)) {
    const stats = combatStats(save);

    const { killMs, foodPerKill, ammoPerKill } = fightPlan(
      stats,
      getMob(active.mob),
      FOOD_HEAL[active.food],
    );

    const inputs: ReadonlyArray<ItemStack> = [
      { item: active.food, count: foodPerKill },
      // A Melee Fight burns none, even one that started with a bow and swapped to a sword.
      ...(active.ammo === undefined ? [] : [{ item: active.ammo, count: ammoPerKill }]),
    ];

    return {
      intervalMs: killMs,
      inputs: inputs.filter((stack) => stack.count > 0),
      outputs: [],
      xp: killXp(getMob(active.mob).xp, stats.style),
      dropTable: getMob(active.mob).dropTable,
    };
  }

  const action = getAction(active.actionId);

  return {
    intervalMs: effectiveIntervalMs(action, save.items),
    inputs: action.inputs,
    outputs: action.outputs,
    xp: [{ skill: action.skill, xp: action.xp }],
    dropTable: null,
  };
}

// One kill of a Mob with a Food, at this Save's combat stats.
export function fightPlanFor(save: Save, mob: MobId, food: FoodId): FightPlan {
  return fightPlan(combatStats(save), getMob(mob), FOOD_HEAL[food]);
}

// How many Completions until one of the plan's Skills gains a Level.
function untilLevelUp(xp: Save["xp"], grants: CompletionPlan["xp"]): number {
  return Math.min(
    Number.POSITIVE_INFINITY,
    ...grants.map(({ skill, xp: perCompletion }) => {
      const level = levelForXp(xp[skill]);

      return level >= MAX_LEVEL || perCompletion <= 0
        ? Number.POSITIVE_INFINITY
        : Math.ceil((xpForLevel(level + 1) - xp[skill]) / perCompletion);
    }),
  );
}

function addXp(xp: Save["xp"], grants: CompletionPlan["xp"], times: number): Save["xp"] {
  if (times === 0) {
    return xp;
  }

  const next: Record<SkillId, number> = { ...xp };

  for (const grant of grants) {
    next[grant.skill] += grant.xp * times;
  }

  return next;
}

// An Action's interval after its Skill's Best Tool bonus. Tools are the only
// thing that changes an interval; Levels never do.
export function effectiveIntervalMs(action: Action, items: Save["items"]): number {
  const bonus = bestTool(action.skill, items)?.speedBonus ?? 0;

  return positive(Math.round(action.intervalMs * (1 - bonus)), `${action.id}'s interval`);
}

export function completionProgress(active: ActiveAction, save: Save, now: number): number {
  const { intervalMs } = completionPlan(save, active);

  return Math.min(Math.max((now - active.lastSettledAt) / intervalMs, 0), 1);
}

export function nextCompletionAt(active: ActiveAction, save: Save): number {
  return active.lastSettledAt + completionPlan(save, active).intervalMs;
}

// How many Completions the held Items can pay for; unlimited with no inputs.
function affordable(items: Save["items"], inputs: ReadonlyArray<ItemStack>): number {
  return Math.min(
    Number.POSITIVE_INFINITY,
    ...inputs.map(({ item, count }) => Math.floor((items[item] ?? 0) / count)),
  );
}

// The first input that can't cover one more Completion, if any.
function shortInput(items: Save["items"], inputs: ReadonlyArray<ItemStack>): ItemId | null {
  return inputs.find(({ item, count }) => (items[item] ?? 0) < count)?.item ?? null;
}

function addStacks(
  items: Save["items"],
  stacks: ReadonlyArray<ItemStack>,
  times: number,
): Save["items"] {
  if (times === 0) {
    return items;
  }

  const next: Partial<Record<ItemId, number>> = { ...items };

  for (const { item, count } of stacks) {
    next[item] = (next[item] ?? 0) + count * times;
  }

  return next;
}
