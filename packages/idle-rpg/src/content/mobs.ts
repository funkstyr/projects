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

// The bronze Area, weakest first. Each Mob can be fought once every Combat Skill reaches
// its Level, and is Too Strong at the Level of the Mob before it.
export const MOBS: ReadonlyArray<Mob> = [
  { id: "field-rat", name: "Field rat", level: 1, health: 20, attack: 1, defence: 0, xp: 10 },
  { id: "hedge-goblin", name: "Hedge goblin", level: 4, health: 35, attack: 2, defence: 3, xp: 18 },
  { id: "wild-boar", name: "Wild boar", level: 7, health: 55, attack: 3, defence: 6, xp: 28 },
  { id: "road-bandit", name: "Road bandit", level: 10, health: 75, attack: 4, defence: 10, xp: 40 },
  { id: "hill-ogre", name: "Hill ogre", level: 14, health: 110, attack: 5, defence: 14, xp: 58 },
];

const MOBS_BY_ID: ReadonlyMap<string, Mob> = new Map(MOBS.map((mob) => [mob.id, mob]));

export function getMob(id: MobId): Mob {
  const mob = MOBS_BY_ID.get(id);

  if (mob === undefined) {
    throw new Error(`Unknown Mob: ${id}`);
  }

  return mob;
}
