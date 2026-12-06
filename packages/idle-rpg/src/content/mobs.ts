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
  | "cave-troll"
  | "mercenary"
  | "war-hound"
  | "orc-raider"
  | "siege-golem"
  | "orc-warlord"
  | "frost-wolf"
  | "ice-wraith"
  | "snow-troll"
  | "griffin"
  | "frost-giant"
  | "fire-imp"
  | "lava-serpent"
  | "magma-golem"
  | "salamander"
  | "fire-drake"
  | "drowned-knight"
  | "sea-serpent"
  | "naga"
  | "kraken-spawn"
  | "abyss-warden"
  | "star-wisp"
  | "void-stalker"
  | "sky-wyrm"
  | "fallen-seraph"
  | "star-dragon";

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
  "mercenary",
  "war-hound",
  "orc-raider",
  "siege-golem",
  "orc-warlord",
  "frost-wolf",
  "ice-wraith",
  "snow-troll",
  "griffin",
  "frost-giant",
  "fire-imp",
  "lava-serpent",
  "magma-golem",
  "salamander",
  "fire-drake",
  "drowned-knight",
  "sea-serpent",
  "naga",
  "kraken-spawn",
  "abyss-warden",
  "star-wisp",
  "void-stalker",
  "sky-wyrm",
  "fallen-seraph",
  "star-dragon",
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
  {
    id: "mercenary",
    area: "steel",
    name: "Mercenary",
    level: 30,
    health: 260,
    attack: 8,
    defence: 32,
    xp: 144,
    dropTable: [
      { item: "bones", chance: 1, count: 3 },
      { item: "hide", chance: 0.65, count: 2 },
      { item: "essence", chance: 0.6, count: 2 },
      { item: "gem", chance: 0.4, count: 1 },
    ],
  },
  {
    id: "war-hound",
    area: "steel",
    name: "War hound",
    level: 33,
    health: 287,
    attack: 8,
    defence: 35,
    xp: 158,
    dropTable: [
      { item: "bones", chance: 1, count: 3 },
      { item: "hide", chance: 0.7, count: 2 },
      { item: "essence", chance: 0.65, count: 2 },
      { item: "gem", chance: 0.43, count: 1 },
    ],
  },
  {
    id: "orc-raider",
    area: "steel",
    name: "Orc raider",
    level: 36,
    health: 314,
    attack: 8,
    defence: 38,
    xp: 173,
    dropTable: [
      { item: "bones", chance: 1, count: 3 },
      { item: "hide", chance: 0.75, count: 2 },
      { item: "essence", chance: 0.7, count: 2 },
      { item: "gem", chance: 0.46, count: 1 },
    ],
  },
  {
    id: "siege-golem",
    area: "steel",
    name: "Siege golem",
    level: 40,
    health: 350,
    attack: 9,
    defence: 42,
    xp: 192,
    dropTable: [
      { item: "bones", chance: 1, count: 3 },
      { item: "hide", chance: 0.8, count: 2 },
      { item: "essence", chance: 0.75, count: 2 },
      { item: "gem", chance: 0.49, count: 1 },
    ],
  },
  {
    id: "orc-warlord",
    area: "steel",
    name: "Orc warlord",
    level: 43,
    health: 377,
    attack: 10,
    defence: 45,
    xp: 206,
    dropTable: [
      { item: "bones", chance: 1, count: 3 },
      { item: "hide", chance: 0.85, count: 2 },
      { item: "essence", chance: 0.8, count: 2 },
      { item: "gem", chance: 0.52, count: 1 },
    ],
  },
  {
    id: "frost-wolf",
    area: "mithril",
    name: "Frost wolf",
    level: 45,
    health: 395,
    attack: 11,
    defence: 47,
    xp: 216,
    dropTable: [
      { item: "bones", chance: 1, count: 4 },
      { item: "hide", chance: 0.65, count: 3 },
      { item: "essence", chance: 0.6, count: 3 },
      { item: "gem", chance: 0.45, count: 1 },
    ],
  },
  {
    id: "ice-wraith",
    area: "mithril",
    name: "Ice wraith",
    level: 48,
    health: 422,
    attack: 11,
    defence: 50,
    xp: 230,
    dropTable: [
      { item: "bones", chance: 1, count: 4 },
      { item: "hide", chance: 0.7, count: 3 },
      { item: "essence", chance: 0.65, count: 3 },
      { item: "gem", chance: 0.48, count: 1 },
    ],
  },
  {
    id: "snow-troll",
    area: "mithril",
    name: "Snow troll",
    level: 52,
    health: 458,
    attack: 11,
    defence: 54,
    xp: 250,
    dropTable: [
      { item: "bones", chance: 1, count: 4 },
      { item: "hide", chance: 0.75, count: 3 },
      { item: "essence", chance: 0.7, count: 3 },
      { item: "gem", chance: 0.51, count: 1 },
    ],
  },
  {
    id: "griffin",
    area: "mithril",
    name: "Griffin",
    level: 55,
    health: 485,
    attack: 13,
    defence: 57,
    xp: 264,
    dropTable: [
      { item: "bones", chance: 1, count: 4 },
      { item: "hide", chance: 0.8, count: 3 },
      { item: "essence", chance: 0.75, count: 3 },
      { item: "gem", chance: 0.54, count: 1 },
    ],
  },
  {
    id: "frost-giant",
    area: "mithril",
    name: "Frost giant",
    level: 58,
    health: 512,
    attack: 13,
    defence: 60,
    xp: 278,
    dropTable: [
      { item: "bones", chance: 1, count: 4 },
      { item: "hide", chance: 0.85, count: 3 },
      { item: "essence", chance: 0.8, count: 3 },
      { item: "gem", chance: 0.57, count: 1 },
    ],
  },
  {
    id: "fire-imp",
    area: "adamant",
    name: "Fire imp",
    level: 60,
    health: 530,
    attack: 14,
    defence: 62,
    xp: 288,
    dropTable: [
      { item: "bones", chance: 1, count: 5 },
      { item: "hide", chance: 0.65, count: 4 },
      { item: "essence", chance: 0.6, count: 4 },
      { item: "gem", chance: 0.5, count: 2 },
    ],
  },
  {
    id: "lava-serpent",
    area: "adamant",
    name: "Lava serpent",
    level: 63,
    health: 557,
    attack: 14,
    defence: 65,
    xp: 302,
    dropTable: [
      { item: "bones", chance: 1, count: 5 },
      { item: "hide", chance: 0.7, count: 4 },
      { item: "essence", chance: 0.65, count: 4 },
      { item: "gem", chance: 0.53, count: 2 },
    ],
  },
  {
    id: "magma-golem",
    area: "adamant",
    name: "Magma golem",
    level: 67,
    health: 593,
    attack: 15,
    defence: 69,
    xp: 322,
    dropTable: [
      { item: "bones", chance: 1, count: 5 },
      { item: "hide", chance: 0.75, count: 4 },
      { item: "essence", chance: 0.7, count: 4 },
      { item: "gem", chance: 0.56, count: 2 },
    ],
  },
  {
    id: "salamander",
    area: "adamant",
    name: "Salamander",
    level: 70,
    health: 620,
    attack: 16,
    defence: 72,
    xp: 336,
    dropTable: [
      { item: "bones", chance: 1, count: 5 },
      { item: "hide", chance: 0.8, count: 4 },
      { item: "essence", chance: 0.75, count: 4 },
      { item: "gem", chance: 0.59, count: 2 },
    ],
  },
  {
    id: "fire-drake",
    area: "adamant",
    name: "Fire drake",
    level: 73,
    health: 647,
    attack: 16,
    defence: 75,
    xp: 350,
    dropTable: [
      { item: "bones", chance: 1, count: 5 },
      { item: "hide", chance: 0.85, count: 4 },
      { item: "essence", chance: 0.8, count: 4 },
      { item: "gem", chance: 0.62, count: 2 },
    ],
  },
  {
    id: "drowned-knight",
    area: "orichalcum",
    name: "Drowned knight",
    level: 75,
    health: 665,
    attack: 17,
    defence: 77,
    xp: 360,
    dropTable: [
      { item: "bones", chance: 1, count: 6 },
      { item: "hide", chance: 0.65, count: 5 },
      { item: "essence", chance: 0.6, count: 5 },
      { item: "gem", chance: 0.55, count: 2 },
    ],
  },
  {
    id: "sea-serpent",
    area: "orichalcum",
    name: "Sea serpent",
    level: 78,
    health: 692,
    attack: 18,
    defence: 80,
    xp: 374,
    dropTable: [
      { item: "bones", chance: 1, count: 6 },
      { item: "hide", chance: 0.7, count: 5 },
      { item: "essence", chance: 0.65, count: 5 },
      { item: "gem", chance: 0.58, count: 2 },
    ],
  },
  {
    id: "naga",
    area: "orichalcum",
    name: "Naga",
    level: 82,
    health: 728,
    attack: 18,
    defence: 84,
    xp: 394,
    dropTable: [
      { item: "bones", chance: 1, count: 6 },
      { item: "hide", chance: 0.75, count: 5 },
      { item: "essence", chance: 0.7, count: 5 },
      { item: "gem", chance: 0.61, count: 2 },
    ],
  },
  {
    id: "kraken-spawn",
    area: "orichalcum",
    name: "Kraken spawn",
    level: 85,
    health: 755,
    attack: 19,
    defence: 87,
    xp: 408,
    dropTable: [
      { item: "bones", chance: 1, count: 6 },
      { item: "hide", chance: 0.8, count: 5 },
      { item: "essence", chance: 0.75, count: 5 },
      { item: "gem", chance: 0.64, count: 2 },
    ],
  },
  {
    id: "abyss-warden",
    area: "orichalcum",
    name: "Abyss warden",
    level: 88,
    health: 782,
    attack: 20,
    defence: 90,
    xp: 422,
    dropTable: [
      { item: "bones", chance: 1, count: 6 },
      { item: "hide", chance: 0.85, count: 5 },
      { item: "essence", chance: 0.8, count: 5 },
      { item: "gem", chance: 0.67, count: 2 },
    ],
  },
  {
    id: "star-wisp",
    area: "starmetal",
    name: "Star wisp",
    level: 90,
    health: 800,
    attack: 21,
    defence: 92,
    xp: 432,
    dropTable: [
      { item: "bones", chance: 1, count: 7 },
      { item: "hide", chance: 0.65, count: 6 },
      { item: "essence", chance: 0.6, count: 6 },
      { item: "gem", chance: 0.6, count: 3 },
    ],
  },
  {
    id: "void-stalker",
    area: "starmetal",
    name: "Void stalker",
    level: 92,
    health: 818,
    attack: 21,
    defence: 94,
    xp: 442,
    dropTable: [
      { item: "bones", chance: 1, count: 7 },
      { item: "hide", chance: 0.7, count: 6 },
      { item: "essence", chance: 0.65, count: 6 },
      { item: "gem", chance: 0.63, count: 3 },
    ],
  },
  {
    id: "sky-wyrm",
    area: "starmetal",
    name: "Sky wyrm",
    level: 95,
    health: 845,
    attack: 21,
    defence: 97,
    xp: 456,
    dropTable: [
      { item: "bones", chance: 1, count: 7 },
      { item: "hide", chance: 0.75, count: 6 },
      { item: "essence", chance: 0.7, count: 6 },
      { item: "gem", chance: 0.66, count: 3 },
    ],
  },
  {
    id: "fallen-seraph",
    area: "starmetal",
    name: "Fallen seraph",
    level: 97,
    health: 863,
    attack: 22,
    defence: 99,
    xp: 466,
    dropTable: [
      { item: "bones", chance: 1, count: 7 },
      { item: "hide", chance: 0.8, count: 6 },
      { item: "essence", chance: 0.75, count: 6 },
      { item: "gem", chance: 0.69, count: 3 },
    ],
  },
  {
    id: "star-dragon",
    area: "starmetal",
    name: "Star dragon",
    level: 100,
    health: 890,
    attack: 22,
    defence: 102,
    xp: 480,
    dropTable: [
      { item: "bones", chance: 1, count: 7 },
      { item: "hide", chance: 0.85, count: 6 },
      { item: "essence", chance: 0.8, count: 6 },
      { item: "gem", chance: 0.72, count: 3 },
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
