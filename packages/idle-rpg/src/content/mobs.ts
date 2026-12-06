import type { DropTable } from "../combat/drop-roll";

export type MobId = "field-rat" | "hedge-goblin" | "wild-boar" | "road-bandit" | "hill-ogre";

// Every Mob id, as a literal the arktype precompile can read (ADR 0013).
export const MOB_IDS: ReadonlyArray<MobId> = [
  "field-rat",
  "hedge-goblin",
  "wild-boar",
  "road-bandit",
  "hill-ogre",
];

// A monster a Fight targets. Health, attack and defence feed the fight math;
// xp is what one kill grants, split across the Combat Skills; every kill rolls dropTable.
export type Mob = {
  id: MobId;
  name: string;
  level: number;
  health: number;
  attack: number;
  defence: number;
  xp: number;
  dropTable: DropTable;
};

// The bronze Area, weakest first. Each Mob can be fought once every Combat Skill reaches
// its Level, and is Too Strong at the Level of the Mob before it.
export const MOBS: ReadonlyArray<Mob> = [
  {
    id: "field-rat",
    name: "Field rat",
    level: 1,
    health: 20,
    attack: 1,
    defence: 0,
    xp: 10,
    dropTable: [
      { item: "bones", chance: 1, count: 1 },
      { item: "hide", chance: 0.25, count: 1 },
      { item: "essence", chance: 0.05, count: 1 },
      { item: "gem", chance: 0.03, count: 1 },
    ],
  },
  {
    id: "hedge-goblin",
    name: "Hedge goblin",
    level: 4,
    health: 35,
    attack: 2,
    defence: 3,
    xp: 18,
    dropTable: [
      { item: "bones", chance: 1, count: 1 },
      { item: "hide", chance: 0.1, count: 1 },
      { item: "essence", chance: 0.1, count: 1 },
      { item: "gem", chance: 0.06, count: 1 },
    ],
  },
  {
    id: "wild-boar",
    name: "Wild boar",
    level: 7,
    health: 55,
    attack: 3,
    defence: 6,
    xp: 28,
    dropTable: [
      { item: "bones", chance: 1, count: 1 },
      { item: "hide", chance: 0.6, count: 1 },
      { item: "essence", chance: 0.2, count: 1 },
      { item: "gem", chance: 0.1, count: 1 },
    ],
  },
  {
    id: "road-bandit",
    name: "Road bandit",
    level: 10,
    health: 75,
    attack: 4,
    defence: 10,
    xp: 40,
    dropTable: [
      { item: "bones", chance: 1, count: 1 },
      { item: "hide", chance: 0.3, count: 2 },
      { item: "essence", chance: 0.35, count: 1 },
      { item: "gem", chance: 0.15, count: 1 },
    ],
  },
  {
    id: "hill-ogre",
    name: "Hill ogre",
    level: 14,
    health: 110,
    attack: 5,
    defence: 14,
    xp: 58,
    dropTable: [
      { item: "bones", chance: 1, count: 2 },
      { item: "hide", chance: 0.5, count: 2 },
      { item: "essence", chance: 0.5, count: 2 },
      { item: "gem", chance: 0.25, count: 1 },
    ],
  },
];

const MOBS_BY_ID: ReadonlyMap<string, Mob> = new Map(MOBS.map((mob) => [mob.id, mob]));

export function getMob(id: MobId): Mob {
  const mob = MOBS_BY_ID.get(id);

  if (mob === undefined) {
    throw new Error(`Unknown Mob: ${id}`);
  }

  return mob;
}
