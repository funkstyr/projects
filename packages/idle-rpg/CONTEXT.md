# Idle RPG

> **In progress.** Built slice by slice from PRD #59, then Woodcutting from PRD #78; terms for later slices (Tools, Tiers, Offline Cap, Away Summary, Save Conflict) may not be in code yet.

A single-player idle game where the player picks an **Action** in a **Skill** and it repeats on its own, earning **XP** and **Items** — including while the tab is closed. Local-first: runs entirely in the browser today, with the data model shaped so saves can later sync to the server.

## Language

### Progression

**Skill**:
A trainable discipline (Mining, Smithing, Fishing, Cooking, Woodcutting, Fletching, Jewelcrafting, Enchanting and the five **Combat Skills**) with its own XP total and level. Gathering Skills (Mining, Fishing, Woodcutting) take no input Items.
_Avoid_: Job, profession, class

**XP**:
Experience points earned in one **Skill**; the **Level** is derived from it, never stored.
_Avoid_: Exp, points

**Level**:
A **Skill**'s rank (1–100), computed from its **XP** via a fixed **XP Curve**.
_Avoid_: Rank, tier

**XP Curve**:
The fixed table mapping **XP** totals to **Levels**, identical for every **Skill**. Each Level costs a quadratic plus an exponential term, and past Level 40 a steep extra term, so most of the curve sits above Level 40: early Levels come in minutes, Level 40 within a day of play, and the last ones take hundreds of hours. One night of Offline Progress reaches roughly Level 30; one full **Offline Cap** from Level 1 stays short of Level 50. The **Save** keeps raw XP, so retuning the curve can move a Skill's Level but never takes earned XP away.
_Avoid_: Level table, progression curve

**Level Requirement**:
The minimum **Level** in an **Action**'s **Skill** needed to start it; in v1 Levels only unlock Actions, never improve them.
_Avoid_: Unlock level, gate

**Tier**:
A material band shared across Skills — bronze (1), iron (15), steel (30), mithril (45), adamant (60), orichalcum (75), starmetal (90) — that groups Actions, Items and Tools of similar Level Requirement. Each Tier's bar unlocks at its Level and its smithed pieces between + 1 and + 9 (the **Tools** axe, pickaxe and harpoon; the **Gear** sword, dagger, shield, helmet, legs, chestplate, shoulders, wrists and boots).
_Avoid_: Grade, rank, quality

### Activity

**Action**:
A repeatable recipe within one **Skill** — fixed interval, optional input **Items**, output **Items**, and XP per completion (e.g. "Mine copper ore", "Smelt bronze bar").
_Avoid_: Task, job, activity, recipe

**Active Action**:
The single **Action** currently running, with the timestamp it started; at most one exists.
_Avoid_: Current task, queue

**Completion**:
One finished cycle of the **Active Action**, which consumes its inputs and grants its outputs and XP.
_Avoid_: Tick, cycle, craft

**Offline Progress**:
The **Completions** computed on load from the time elapsed since the **Active Action** started, capped at the **Offline Cap** and stopping early if inputs run out.
_Avoid_: Idle gains, catch-up

**Offline Cap**:
The most elapsed time **Offline Progress** will credit (7 days).
_Avoid_: Max idle time

**Stop Reason**:
Why the last **Active Action** ended — the player stopped it, or an input **Item** ran out (naming the Item).
_Avoid_: Error, failure

**Away Summary**:
What **Offline Progress** granted since the player was last here (tab closed or hidden for at least 60 seconds): Items gained/spent, XP gained, and the **Stop Reason** if the Action ended. Shorter absences are credited silently.
_Avoid_: Welcome back screen, offline report

### Combat

**Combat Skill**:
One of the five **Skills** trained by fighting: **Melee**, **Ranged**, **Magic** (the three attack styles), **Defence** and **Stamina**. Each kill's XP splits about evenly between the attack style's Skill, Defence and Stamina (the attack style takes any remainder), so all three train at the pace of a gathering Skill.
_Avoid_: Combat stat, attribute

**Stamina**:
The **Combat Skill** that sets the player's maximum health, and so how much food a **Fight** burns; every Fight trains it.
_Avoid_: Hitpoints, HP, health, constitution

**Fight**:
An **Action** against one **Mob** — the one kind of Action with no single **Skill** and no **Level Requirement**, gated only by **Too Strong**; each **Completion** is one kill. Its interval (time to kill) and the food it consumes are computed from the player's and the Mob's stats as expected values, not simulated blow by blow.
_Avoid_: Battle, encounter

**Mob**:
A monster a **Fight** targets, with fixed stats and a **Drop Table**.
_Avoid_: Monster, enemy, NPC

**Attack Style**:
Melee, Ranged or Magic, decided by the main-hand weapon (sword, bow, staff).
_Avoid_: Combat type, damage type

**Archetype**:
A fighting identity tied to one **Attack Style**: Warrior (Melee with a shield), Rogue (Melee with an off-hand dagger), Ranger (Ranged), Wizard (Magic). Switchable whenever no **Fight** is active.
_Avoid_: Class, job, spec

**Special Move**:
An **Archetype**'s ability, unlocked at **Combat Skill** Levels and scaling off its style's Skill plus Defence or Stamina. The player picks two unlocked ones; each fires on its own every few attacks, so it changes a Fight's expected time to kill, damage taken or healing rather than needing input.
_Avoid_: Ability, skill (a **Skill** is a discipline), spell, cooldown

**Dungeon**:
One per **Area**, a few Levels above its strongest **Mob**: trash Mobs, then two **Mini-bosses**, then a **Final Boss**. One **Completion** is a whole run: its interval and Food and Ammunition cost are the sums over all stages, every stage's **Drop Table** rolls, and it is **Too Strong** if any stage is. Runs repeat like any **Action**, with no lockout.
_Avoid_: Raid, instance, run (as the noun for the place)

**Equipment Slot**:
One of the 12 places a piece of **Gear** is worn: main hand, off hand, head, shoulders, chest, wrists, legs, boots, neck, two rings, trinket.
_Avoid_: Paper doll, loadout

**Gear**:
An **Item** that can be equipped in an **Equipment Slot**, with fixed stats and a **Rarity**. Like every Item it stacks as a count; there are no per-drop random stats.
_Avoid_: Equipment, loot, armour (as the general term)

**Rarity**:
A fixed property of a **Gear** Item: common (crafted, the **Tier**'s baseline), green (a little better), blue (clearly better, with an Archetype-flavoured stat) or epic (best for its Tier; later Dungeons' Final Bosses only). Crafting only ever makes common Gear; every higher Rarity drops.
_Avoid_: Quality, grade, tier (a **Tier** is a material band)

**Drop Table**:
A **Mob**'s possible Item drops, each with a chance. Drops are rolled from a seed kept in the **Save**, so a batch of **Offline Progress** grants exactly what watching would have.
_Avoid_: Loot table, RNG

**Food**:
The one cooked Item the player picks for a **Fight**; it is an input, and its heal value sets how many are eaten per kill. Running out ends the Fight with the ordinary "out of" **Stop Reason**. Losing costs nothing: no death, no item loss.
_Avoid_: Consumable, potion, healing

**Ammunition**:
The second **Fight** input for the ranged and magic styles: arrows (Fletching) for Ranged, runes (Enchanting) for Magic. Melee uses only **Food**. One is burned per attack, an attack every 2.4 s, so a slower kill burns more. A Fight records the Ammunition it fires, picked like its Food, and ends "out of" it as it would out of Food.
_Avoid_: Ammo, reagents, mana

**Too Strong**:
The start refusal for a **Fight** whose one kill would cost more than the player's full health; it is decided before the Fight starts, so a started Fight only ever ends by running out of an input.
_Avoid_: Death, defeat, losing

**Power**:
A **Gear** stat that raises damage in one attack style (Melee, Ranged or Magic); mostly on weapons.
_Avoid_: Attack, damage bonus, strength

**Armour**:
A **Gear** stat that lowers damage taken; mostly on worn pieces.
_Avoid_: Defence (that is the **Skill**), AC, protection

**Equip Requirement**:
The **Level** needed to wear a piece of **Gear**: the style's Skill for a weapon, **Defence** for anything worn, at its **Tier**'s Level (or its own Level for a dropped piece). Equipping moves one unit out of the stack into the slot.
_Avoid_: Level Requirement (that gates an **Action**)

**Area**:
One of seven places, one per **Tier**, each holding five **Mobs** spread across that Tier's Levels. Areas have no gate of their own; **Too Strong** does the gating.
_Avoid_: Zone, map, region

### Inventory

**Item**:
A stackable resource (e.g. copper ore, bronze bar, raw shrimp, cooked shrimp, oak log) held as a count.
_Avoid_: Resource, material, loot

**Essence**:
An **Item** only **Mobs** drop (every Mob may; stronger ones more often), spent by Enchanting on runes, staves and robes. Like hides, it has no **Action** that makes it.
_Avoid_: Mana, magic dust

**Gem**:
An **Item** only **Mobs** drop (every Mob may; stronger ones more often), cut by Jewelcrafting and set with silver or gold bars into rings, amulets and charms. Like hides and essences, no **Action** makes a rough gem; cutting turns it into a cut gem.
_Avoid_: Jewel, stone, crystal

**Tool**:
An **Item** made by Smithing that shortens the interval of every **Action** in one gathering **Skill** (pickaxe → Mining, harpoon → Fishing, axe → Woodcutting). Never equipped, so never **Gear**.
_Avoid_: Gear, equipment, upgrade

**Best Tool**:
The highest-tier **Tool** the player owns for a **Skill**; it is applied automatically — there is no equipping.
_Avoid_: Equipped tool, active tool

## Relationships

- A **Skill** has many **Actions**; an **Action** belongs to exactly one **Skill**, except a **Fight** or **Dungeon** run, whose XP is split across the **Combat Skills**
- An **Action** may consume **Items** produced by an **Action** in another **Skill** (Mining → Smithing, Fishing → Cooking)
- An **Action** has exactly one **Level Requirement** in its own **Skill**
- A **Completion** is deterministic: the same **Action** always consumes and grants the same Items and XP, except a **Fight**'s **Drop Table** rolls, which come from the seed in the **Save**
- A **Fight** is an ordinary **Action**: it is the **Active Action**, it is settled by the same rule online and offline, and it ends with a **Stop Reason**
- Smithing produces **Tools**; Mining, Fishing and Woodcutting each use at most one **Best Tool**; Cooking and Smithing use none in v1. A Tool of Tier _n_ shortens intervals by _n_ × 10%
- **Tools** are the only thing that changes a gathering or crafting **Action**'s interval — **Levels** never do. A **Fight**'s interval is its time to kill, which the player's Combat Skill Levels, **Gear** and the **Mob** decide
- Crafting Skills turn dead-end Items into **Gear** and **Ammunition**: Fletching (logs, hides → bows, arrows, ranged leathers), Jewelcrafting (silver and gold bars, gems → neck, rings, trinket), Enchanting (essences, logs → staves, robes, runes); Smithing also makes metal shoulders, wrists and boots
- **Mobs** drop materials (hides, bones, essences, gems) and occasionally **Gear**; there is no currency. Gathering never rolls: only **Drop Tables** do
- Smithing also makes a dagger in every metal **Tier**, the Rogue's off-hand weapon: worn instead of a shield, it adds Melee Power rather than Armour
- There is at most one **Active Action** at a time
- **Offline Progress** is a batch of **Completions** of the **Active Action**, computed by exactly the same rule that credits Completions while the player watches; online and offline differ only in batch size
- When an **Active Action** can't pay its inputs it ends — there is then no **Active Action** — and its **Stop Reason** is recorded
- An **Away Summary** reports one batch of **Offline Progress**

## Example dialogue

> **Dev:** "If I close the tab while smelting bronze bars and come back an hour later, do I get an hour of **Completions**?"
> **Domain expert:** "Only as many as your ores cover — **Offline Progress** stops at the first **Completion** whose inputs you can't pay for. The Action ends, and your **Away Summary** says 'stopped: out of tin ore'. Nothing restarts on its own."
> **Dev:** "And if I'm gone a week?"
> **Domain expert:** "You're credited the **Offline Cap** — 7 days — and no more."

### Persistence

**Save**:
The player's entire game state on one device — Skills' XP, Items, the Active Action, and its revision — and the unit that will sync.
_Avoid_: Profile, account, slot

**Save Conflict**:
A sync where the cloud **Save** has moved on since this device last synced; the player resolves it by keeping one Save whole.
_Avoid_: Merge, sync error

## Future direction

Combat is being designed (phased: core Melee → all Areas with Ranged and Magic → Archetypes → Dungeons and Rarity loot → Duels); it is the sink for cooked food and smithed **Gear**. Duels between players wait on server-owned Save sync, since a local Save can be inflated; their rewards and ranking are undecided. Combat's model is recorded in `docs/adr/0014-idle-rpg-combat-as-expected-value-action.md`. Fletching is the first sink for logs and hides: each Tier's arrows, a bow cut from the log Woodcutting reaches at that Tier, and leathers studded with the Tier's bar. Enchanting is the sink for essences: each Tier's runes, a staff and robes from the same Tier's logs. Bows and arrows arm Ranged combat, staves and runes Magic. Still to come: a later crafting Skill (Jewelcrafting) for silver and gold bars, which stay deliberate dead ends until then.

## Flagged ambiguities

- "Idle clicker" — resolved: this is an idle game (actions repeat on a timer), **not** a clicker (no per-click rewards).
