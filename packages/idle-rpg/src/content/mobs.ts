import type { DropTable } from "../combat/drop-roll";
import { METALS } from "./smithing";
import type { Metal } from "./smithing";

export type MobId =
  | "field-rat"
  | "hedge-goblin"
  | "wild-boar"
  | "road-bandit"
  | "hill-ogre"
  | "cave-spider"
  | "tunnel-kobold"
  | "rust-hound"
  | "rock-crawler"
  | "cave-troll";

// Every Mob id, as a literal the arktype precompile can read (ADR 0013).
export const MOB_IDS: ReadonlyArray<MobId> = [
  "field-rat",
  "hedge-goblin",
  "wild-boar",
  "road-bandit",
  "hill-ogre",
  "cave-spider",
  "tunnel-kobold",
  "rust-hound",
  "rock-crawler",
  "cave-troll",
];

// A monster a Fight targets. Health, attack and defence feed the fight math;
// xp is what one kill grants, split across the Combat Skills; every kill rolls dropTable.
export type Mob = {
  id: MobId;
  // The Area it is fought in: one per Tier, named for the Tier's metal.
  area: Metal;
  name: string;
  level: number;
  health: number;
  attack: number;
  defence: number;
  xp: number;
  dropTable: DropTable;
};

// Every Area's Mobs, weakest first, Area by Area in Tier order. Each Mob can be fought once
// every Combat Skill reaches its Level, and is Too Strong at the Level of the Mob before it
// (the first of an Area at the last of the Area before). Nothing else gates an Area.
export const MOBS: ReadonlyArray<Mob> = [
  {
    id: "field-rat",
    area: "bronze",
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
    area: "bronze",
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
    area: "bronze",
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
    area: "bronze",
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
    area: "bronze",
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
  {
    id: "cave-spider",
    area: "iron",
    name: "Cave spider",
    level: 15,
    health: 125,
    attack: 5,
    defence: 16,
    xp: 66,
    dropTable: [
      { item: "bones", chance: 1, count: 2 },
      { item: "hide", chance: 0.5, count: 2 },
      { item: "essence", chance: 0.5, count: 2 },
      { item: "gem", chance: 0.3, count: 1 },
    ],
  },
  {
    id: "tunnel-kobold",
    area: "iron",
    name: "Tunnel kobold",
    level: 18,
    health: 150,
    attack: 6,
    defence: 19,
    xp: 80,
    dropTable: [
      { item: "bones", chance: 1, count: 2 },
      { item: "hide", chance: 0.5, count: 2 },
      { item: "essence", chance: 0.55, count: 2 },
      { item: "gem", chance: 0.35, count: 1 },
    ],
  },
  {
    id: "rust-hound",
    area: "iron",
    name: "Rust hound",
    level: 21,
    health: 180,
    attack: 6,
    defence: 22,
    xp: 96,
    dropTable: [
      { item: "bones", chance: 1, count: 2 },
      { item: "hide", chance: 0.8, count: 2 },
      { item: "essence", chance: 0.6, count: 2 },
      { item: "gem", chance: 0.35, count: 1 },
    ],
  },
  {
    id: "rock-crawler",
    area: "iron",
    name: "Rock crawler",
    level: 24,
    health: 210,
    attack: 6,
    defence: 26,
    xp: 114,
    dropTable: [
      { item: "bones", chance: 1, count: 2 },
      { item: "hide", chance: 0.6, count: 2 },
      { item: "essence", chance: 0.65, count: 2 },
      { item: "gem", chance: 0.4, count: 1 },
    ],
  },
  {
    id: "cave-troll",
    area: "iron",
    name: "Cave troll",
    level: 28,
    health: 250,
    attack: 7,
    defence: 30,
    xp: 136,
    dropTable: [
      { item: "bones", chance: 1, count: 3 },
      { item: "hide", chance: 0.7, count: 2 },
      { item: "essence", chance: 0.75, count: 2 },
      { item: "gem", chance: 0.45, count: 1 },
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

// The Areas that have Mobs, in Tier order.
export const AREAS: ReadonlyArray<Metal> = METALS.filter((metal) =>
  MOBS.some((mob) => mob.area === metal),
);

// An Area's Mobs, weakest first.
export function mobsIn(area: Metal): ReadonlyArray<Mob> {
  return MOBS.filter((mob) => mob.area === area);
}
