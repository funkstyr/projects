export type MobId = "field-rat";

// Every Mob id, as a literal the arktype precompile can read (ADR 0013).
export const MOB_IDS: ReadonlyArray<MobId> = ["field-rat"];

// A monster a Fight targets. Health, attack and defence feed the fight math;
// xp is what one kill grants, split across the Combat Skills.
export type Mob = {
  id: MobId;
  name: string;
  level: number;
  health: number;
  attack: number;
  defence: number;
  xp: number;
};

// The bronze Area, weakest first.
export const MOBS: ReadonlyArray<Mob> = [
  { id: "field-rat", name: "Field rat", level: 1, health: 20, attack: 1, defence: 0, xp: 10 },
];

const MOBS_BY_ID: ReadonlyMap<string, Mob> = new Map(MOBS.map((mob) => [mob.id, mob]));

export function getMob(id: MobId): Mob {
  const mob = MOBS_BY_ID.get(id);

  if (mob === undefined) {
    throw new Error(`Unknown Mob: ${id}`);
  }

  return mob;
}
