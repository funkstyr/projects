---
status: accepted
---

# Idle RPG: combat is an expected-value Action, with drops rolled from a seed in the Save

Combat in the Idle RPG (`packages/idle-rpg`) is not simulated blow by blow. A **Fight** is an ordinary **Action**: each **Completion** is one kill, and its interval (time to kill) and **Food** and **Ammunition** cost are computed as expected values from the player's **Combat Skill** Levels, **Gear** and picked **Special Moves**, and from the **Mob**'s stats. A **Dungeon** run is one Completion whose cost is the sum over its stages. Fights therefore go through the same `settle` as every other Action, online and offline, with no second progress path. Whether a Fight can be won is decided before it starts (**Too Strong**), so a started Fight only ends by running out of an input. The only randomness, **Drop Table** rolls, comes from a seeded PRNG kept in the **Save** (seed plus a roll counter). A batch of **Offline Progress** grants exactly the drops that watching would have, and tests stay reproducible. See `packages/idle-rpg/CONTEXT.md` for the domain language.

## Considered Options

- **Turn-by-turn simulation (hits, misses, crits, HP over time)**: rejected. Offline Progress would have to replay every blow, up to 7 days of them, or settle by a different rule than online play, which breaks "online and offline differ only in batch size". Outcomes would also vary between identical batches, and the Away Summary and tests would be harder to make exact.
- **Random combat outcomes per Completion (can lose a kill, take variable damage)**: rejected. It adds failure to a game whose rule is that a Completion is deterministic, and makes Food costs unpredictable offline.
- **Unseeded `Math.random()` for drops**: rejected. The engine is pure (time is always a parameter). A hidden random source would make `settle` non-reproducible and let a reload re-roll drops.
- **Drops as fractional expected counts (no randomness at all)**: rejected. Rare Gear (1 in 2,000) can't be granted fractionally, and the chase is the point of Rarity.

## Consequences

- The Save gains the roll seed and counter, the equipped **Gear** per **Equipment Slot**, the chosen **Archetype**, Special Moves and Food. Like a new Skill, each needs a default so older sealed Saves still load.
- Special Moves must be expressible as modifiers on the expected-value formulas (time to kill, damage taken, healing). A move that needs a mid-fight decision doesn't fit this model.
- Duels between players (deferred until server-owned sync) will need either a separate resolution or this same expected-value comparison. Keep the stat model symmetric enough for that.
