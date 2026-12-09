# packages/idle-rpg layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── content/                 # Skills (Action Skills + Combat Skills), Items (ids in inventory order; their names in item-names), Actions (one file per Skill), Tools + Best Tool, Mobs (each in an Area named for its Tier, with Drop Tables; AREAS in Tier order, mobsIn), Food (heal values), Gear (slot, Power or Armour, Equip Requirement for each smithed sword, dagger, shield, helmet, shoulders, chestplate, wrists, legs and boots, each fletched bow and leather, each enchanted staff and robe and each jewelcrafted ring, amulet and charm; a ring's Gear slot is "ring", which fits either ring slot), Ammunition (arrows for Ranged, runes for Magic, as a literal list), crafting (the Tier wood and pace shared by crafting Skills), Fletching (each Tier's arrows, bow and studded leathers), Enchanting (each Tier's runes, staff and robes), Jewelcrafting (cutting gems, then each Tier's ring, amulet and charm set in silver or gold), catalog lookups
├── combat/                  # Pure fight-math (time to kill, Food and Ammunition per kill, Too Strong against full health from Stamina), drop-roll (a kill's drops from the Save's seed and counter), combat-stats (the Attack Style from the main hand, its Skill Level, equipped Power in that style and Armour; the Equip Requirement check) and kill-xp (a kill's XP split about evenly across the style's Skill, Defence and Stamina); the Combat tab UI: combat-panel, fight-card, item-picker (the Food and Ammunition Selects)
├── progression/xp-curve.ts  # XP Curve (Levels 1–100): levelForXp, xpForLevel, levelProgress
├── progression/pacing.test.ts # Balance guard: hours to Level 2 / 40 / 50 / 100 at the best Actions (crafting Skills too, bar the Offline Cap check); Combat Skills to Level 40 / 50 at the best Mob that isn't Too Strong, without Gear and in the best Gear their Levels allow (Ranged and Magic within 10% of Melee); each Tier's arrows and runes made per hour cover the best Fight's burn
├── icons/                   # Inline SVG icons: SkillIcon, ItemIcon, ActionIcon (drawn as its output Item), LockIcon, BagIcon; ITEM_ICONS spec table; glyphs per family (item, piece, material, fletched, enchanted, jewel)
├── engine/engine.ts         # Pure: startAction, startFight, stopAction, settle(save, now) over one Completion plan for Actions and Fights, credited in segments split at Level-ups; OFFLINE_CAP_MS
├── engine/equipment.ts      # Pure: equip(save, item, now, slot?), unequip(save, slot, now), settling a running Fight first; a ring fills the given ring slot, else the first empty one, else ring one
├── engine/away-summary.ts   # Pure: awaySummary(before, after), AWAY_SUMMARY_MIN_MS
├── engine/postcondition.ts  # finite / positive: the fight plan and an Action's interval throw on NaN, Infinity or a zero interval
├── engine/settle.properties.test.ts # fast-check: one settle = any split within the Offline Cap; only the last Cap of a longer absence counts; no count below 0; a clock set back changes nothing
├── store/save-store.ts      # TanStack DB localStorage collections (@projects/local-store row-collection) ↔ Save; meta row (saveId, revision, drop seed and counter); one equipment row per filled slot; seal check on load
├── store/save-schema.ts     # SaveSnapshot type + arktype schema, snapshotOf(save, meta)
├── store/save-seal.ts       # Salted hash of a snapshot; the sealed copy at `<prefix>:sealed`
├── store/snapshot.ts        # Whole-Save snapshot: toSnapshot, parseSnapshot (arktype), fromSnapshot
├── store/fixtures/          # Golden Saves, one per older shape (before combat, drops, equipment, Ranged), each written by that version's own engine; never edited
├── store/save-fixtures.test.ts # Each golden Save restores with its values (missing Skills at 0 XP, a seed from its saveId, nothing worn)
├── store/snapshot.properties.test.ts # fast-check: any valid Save survives snapshot → JSON → restore unchanged
├── use-idle-game.ts         # Hook: live queries, schedules the next settle, catches up on load / tab visible
├── use-now.ts               # Ticking clock for progress display only
├── format.ts                # formatSeconds, formatXp for display
├── tab-strip.ts             # TAB_STRIP / STRIP_TAB: a Tabs list that scrolls sideways in one row (Skills on a phone, recipes, Areas)
├── styles.css               # Tailwind @source for the package (exported as ./styles.css)
├── active-action/, actions/, skills/, inventory/, away/, equipment/   # UI ducks (equipment: the Combat tab's Equipment panel)
├── idle-rpg-app.tsx         # App shell (subpath-exported)
└── idle-rpg-agent.test.tsx  # ui-sdk agent mines ore, reads inventory and Level
```
