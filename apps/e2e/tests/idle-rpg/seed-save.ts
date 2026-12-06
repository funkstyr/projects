import type { Page } from "@playwright/test";

type Seed = { items?: Record<string, number>; xp?: Record<string, number> };

// One stored row: an Item's count or a Skill's XP.
type Row = { id: string; count: number } | { id: string; xp: number };

// TanStack DB's localStorage rows: `s:<id>` → { versionKey, data }.
function rows(entries: ReadonlyArray<Row>): string {
  return JSON.stringify(
    Object.fromEntries(
      entries.map((data) => [`s:${data.id}`, { versionKey: crypto.randomUUID(), data }]),
    ),
  );
}

// Writes a Save's Item and Skill rows before the Idle RPG loads, unsealed: with no seal yet,
// the store trusts valid rows and seals them (packages/idle-rpg/src/store). Only the first
// load is seeded, so a reload keeps what the game wrote since.
export async function seedSave(page: Page, { items = {}, xp = {} }: Seed): Promise<void> {
  await page.addInitScript(
    ([itemRows, skillRows]) => {
      if (localStorage.getItem("idle-rpg:sealed") !== null) {
        return;
      }

      localStorage.setItem("idle-rpg:items", itemRows);
      localStorage.setItem("idle-rpg:skills", skillRows);
    },
    [
      rows(Object.entries(items).map(([id, count]) => ({ id, count }))),
      rows(Object.entries(xp).map(([id, value]) => ({ id, xp: value }))),
    ],
  );
}
