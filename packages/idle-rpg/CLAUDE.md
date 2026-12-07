# packages/idle-rpg

Idle RPG: a local-first idle skilling game. Pure engine + TanStack DB save store + React UI. Consumed by `apps/web` and `apps/static` at `/idle`. Domain language lives in `CONTEXT.md`; storage decisions in `docs/adr/0008-idle-rpg-local-first-save.md`.

## Layout

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── content/                 # Skills (Action Skills + Combat Skills), Items (ids in inventory order; their names in item-names), Actions (one file per Skill), Tools + Best Tool, Mobs (each in an Area named for its Tier, with Drop Tables; AREAS in Tier order, mobsIn), Food (heal values), Gear (slot, Power or Armour, Equip Requirement for each smithed sword, dagger, shield, helmet, shoulders, chestplate, wrists, legs and boots, each fletched bow and leather, each enchanted staff and robe and each jewelcrafted ring, amulet and charm; a ring's Gear slot is "ring", which fits either ring slot), Ammunition (arrows for Ranged, runes for Magic, as a literal list), crafting (the Tier wood and pace shared by crafting Skills), Fletching (each Tier's arrows, bow and studded leathers), Enchanting (each Tier's runes, staff and robes), Jewelcrafting (cutting gems, then each Tier's ring, amulet and charm set in silver or gold), catalog lookups
├── combat/                  # Pure fight-math (time to kill, Food and Ammunition per kill, Too Strong against full health from Stamina), drop-roll (a kill's drops from the Save's seed and counter), combat-stats (the Attack Style from the main hand, its Skill Level, equipped Power in that style and Armour; the Equip Requirement check) and kill-xp (a kill's XP split about evenly across the style's Skill, Defence and Stamina); the Combat tab UI: combat-panel, fight-card, item-picker (the Food and Ammunition Selects)
├── progression/xp-curve.ts  # XP Curve (Levels 1–100): levelForXp, xpForLevel, levelProgress
├── progression/pacing.test.ts # Balance guard: hours to Level 2 / 40 / 50 / 100 at the best Actions (crafting Skills too, bar the Offline Cap check); Combat Skills to Level 40 / 50 at the best Mob that isn't Too Strong, without Gear and in the best Gear their Levels allow (Ranged and Magic within 10% of Melee); each Tier's arrows and runes made per hour cover the best Fight's burn
├── icons/                   # Inline SVG icons: SkillIcon, ItemIcon, ActionIcon (drawn as its output Item), LockIcon; ITEM_ICONS spec table; glyphs per family (item, piece, material, fletched, enchanted, jewel)
├── engine/engine.ts         # Pure: startAction, startFight, stopAction, settle(save, now) over one Completion plan for Actions and Fights, credited in segments split at Level-ups; OFFLINE_CAP_MS
├── engine/equipment.ts      # Pure: equip(save, item, now, slot?), unequip(save, slot, now), settling a running Fight first; a ring fills the given ring slot, else the first empty one, else ring one
├── engine/away-summary.ts   # Pure: awaySummary(before, after), AWAY_SUMMARY_MIN_MS
├── store/save-store.ts      # TanStack DB localStorage collections (@projects/local-store row-collection) ↔ Save; meta row (saveId, revision, drop seed and counter); one equipment row per filled slot; seal check on load
├── store/save-schema.ts     # SaveSnapshot type + arktype schema, snapshotOf(save, meta)
├── store/save-seal.ts       # Salted hash of a snapshot; the sealed copy at `<prefix>:sealed`
├── store/snapshot.ts        # Whole-Save snapshot: toSnapshot, parseSnapshot (arktype), fromSnapshot
├── use-idle-game.ts         # Hook: live queries, schedules the next settle, catches up on load / tab visible
├── use-now.ts               # Ticking clock for progress display only
├── format.ts                # formatSeconds, formatXp for display
├── styles.css               # Tailwind @source for the package (exported as ./styles.css)
├── active-action/, actions/, skills/, inventory/, away/, equipment/   # UI ducks (equipment: the Combat tab's Equipment panel)
├── idle-rpg-app.tsx         # App shell (subpath-exported)
└── idle-rpg-agent.test.tsx  # ui-sdk agent mines ore, reads inventory and Level
```

## Subpath exports

`./idle-rpg-app`, `./styles.css`.

## Commands

| Command                                       | Purpose                            |
| --------------------------------------------- | ---------------------------------- |
| `bun --filter @projects/idle-rpg dev`         | tsdown --watch                     |
| `bun --filter @projects/idle-rpg build`       | tsdown                             |
| `bun --filter @projects/idle-rpg test`        | vitest run                         |
| `bun --filter @projects/idle-rpg check-types` | tsc --build && tsc --noEmit -p src |

## Conventions

- **The Away Summary diffs two Saves** (when the player left vs after catching up), so it stays right even when a throttled background timer settled part of the absence.
- **Engine is pure.** No React, DOM, I/O or `Date.now()`; time is always a parameter. Online and offline progress both go through `settle`; never add a second path.
- **Sync-ready, not synced (ADR 0008).** Every changing `writeSave` bumps `revision`; `saveId` is made on the device. Rows are keyed by domain ids only (Skill id, Item id, `active`), never a server id. Restore a Save only through `parseSnapshot` → `fromSnapshot`, which replaces it whole.
- **The Save is sealed.** Every changing `writeSave` and every `replaceSave` writes a sealed copy (snapshot + salted hash) to `<prefix>:sealed`. On load, rows that are invalid or don't match the seal are rolled back to that copy. With no valid seal (a Save from before sealing), valid rows are trusted and sealed, and invalid ones become a fresh Save. A seal written before a Skill existed still matches (the missing Skill counts as 0 XP), so adding a Skill needs no migration. It stops edits made by hand in DevTools, not a determined cheat (the salt ships in the bundle) or a moved system clock; real protection waits on server-owned sync. Never write the collections around `writeSave`/`replaceSave`, or the next load rolls the change back.
- **The Save is the engine's value type.** The store only maps it to and from collection rows (`readSave`, `writeSave`); no rules live there. XP is stored, Level is always derived.
- **Retuning the XP Curve never costs a player XP.** The Save stores raw XP only; a new curve may move a Skill's Level up or down, but earned XP is never rewritten, clamped or converted. Never store a Level (or anything derived from the curve) in the Save.
- **A Fight is an Active Action of its own shape** (`{ mob, food, ammo? }` beside an Action's `{ actionId }`; `isFight` tells them apart). `settle` credits both through one Completion plan, so a Fight is settled online and offline by the same rule; its interval and Food per kill come from `fight-math` as expected values (ADR 0014), worked out again after every Level-up within a batch, so one long batch credits what many short ones would. A Ranged or Magic Fight's `ammo` is one more input of its Completion plan, so it ends "out of" whichever of Food and Ammunition runs out first; a Fight with no `ammo` (every one from before Ranged) fires none, and the seal covers `ammo` only when present. Mob, Food and Ammunition ids the Save schema checks are literal lists (`MOB_IDS`, `FOOD_IDS`, `AMMO_IDS`) so the arktype precompile can read them.
- **Drops are seeded, never `Math.random()` (ADR 0014).** Each Fight kill rolls its Mob's Drop Table from the Save's `dropSeed` and `dropCounter` (`combat/drop-roll.ts`), and the counter advances once per kill, so a batch split anywhere grants the same drops; Actions never roll. A fresh Save's seed is made on the device; a Save from before drops gets the seed its `saveId` hashes to, and its seal (which covers the seed and counter only when present) still matches.
- **The main-hand weapon decides the Attack Style** (empty hand or sword: Melee; bow: Ranged; staff: Magic), never stored. Gear Power is per style and counts only while fighting in it; Armour counts in every style. Fight math treats every style alike (no Mob resists one), so styles differ only by Skill, Gear and Ammunition.
- **Equipment is worn, not held.** Equipping moves one unit from the stack into its slot (and a replaced piece back); the Save's `equipment` maps each filled slot to its Item. `equip`/`unequip` settle the Active Action first, so a Fight's Completions already due keep the old pace. A change that would leave the running Fight Too Strong, or without Ammunition for its style (or too little for one kill), is refused (Unequip, or Equip of a weaker piece or another weapon), so a started Fight still only ends by running out. A Save sealed before combat has no `equipment` in its seal and loads with every slot empty.
- **Content is data.** Balancing means editing `content/*`, not the engine. Retuning the XP Curve or Action XP/intervals must keep `pacing.test.ts` green. A new Item needs an `ITEM_ICONS` entry (the `Record<ItemId, …>` type enforces it) whose look differs from every other Item's.
- **Agent-operable UI.** Skills are a ui-sdk Tabs list ("Skills"); a Skill whose Actions carry a `group` (Smithing, Fletching, Enchanting, Jewelcrafting) nests a second Tabs list ("Smithing recipes": Bars, then one tab per metal; "Fletching recipes", "Enchanting recipes" and "Jewelcrafting recipes": one tab per Tier); Action buttons read "Start <Action name>"; the Active Action is a Progress named "Active Action: <name>"; Levels and Item counts are Meters ("Mining level", "Copper ore in inventory"). Combat is the last tab ("combat") of the Skills list: Meters "Melee level", "Ranged level", "Magic level", "Defence level", "Stamina level", a Select named "Food" and, when the main hand is a bow or a staff, one named "Ammunition" offering only that style's (arrows or runes), and an "Areas" Tabs list with one tab per Area in Tier order ("bronze", "iron", "steel", "mithril", "adamant", "orichalcum", "starmetal"), each holding one card per Mob (an `article` named by the Mob) with a "Fight <Mob>" button; a running Fight's Progress is "Active Action: Fight <Mob>". Below the Areas, an Equipment section holds one card per Equipment Slot (an `article` named by the slot, 12 in all: "Main hand", "Off hand", "Head", "Shoulders", "Chest", "Wrists", "Legs", "Boots", "Neck", "Ring one", "Ring two", "Trinket") with "Unequip <Item>" for the worn piece and "Equip <Item>" for each held piece that fits; a ring shows in both ring cards as "Equip <Item> in Ring one" / "in Ring two". A refused Start or Fight stays focusable (`focusableWhenDisabled`) and is described by its reason ("Locked until Level 15", "Not enough Tin ore", "Too strong", "Needs Ammunition", "Needs Melee 15"); with no Active Action the top bar is a `status` carrying the Stop Reason. The Away Summary is a dialog named "Away Summary", closed by "Continue". Keep these names stable: the agent test and e2e match them.
- **Collections come from `@projects/local-store`** (`createRowCollection`, `upsert`/`remove`/`replaceRows`), with no row schema: the seal check validates the whole Save, so a bad row rolls the Save back rather than being dropped on its own. Text TanStack DB can't read is cleared on load, so it rolls back too instead of erroring.
- Route files render a Skeleton until `useIsClient()`, because the store reads localStorage.
