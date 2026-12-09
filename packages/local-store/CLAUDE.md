# packages/local-store

Browser saves on TanStack DB localStorage collections, shared by every package that keeps state in the browser (`idle-rpg`, `tic-tac-toe`, `royalty`, `workout-timer`). Decision and history: `docs/adr/0008-idle-rpg-local-first-save.md`.

## Layout

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── row-collection.ts   # createRowCollection (localStorage collection of rows keyed by `id`, arktype check on load), upsert/remove/replaceRows
├── browser-storage.ts  # browserStorage() (localStorage, or an in-memory stand-in on the server / blocked storage), perStorage(create), memoryStorage()
└── legacy-key.ts       # migrateLegacyKey: move a pre-collections blob in once, then remove its key
```

Tests: `row-collection.test.ts`, and `legacy-key.test.ts` (which also covers `browser-storage.ts`). Tests run in node with `memoryStorage()`, no jsdom.

## Subpath exports

`./row-collection`, `./browser-storage`, `./legacy-key`.

## Commands

| Command                                          | Purpose                            |
| ------------------------------------------------ | ---------------------------------- |
| `bun --filter @projects/local-store dev`         | tsdown --watch                     |
| `bun --filter @projects/local-store build`       | tsdown                             |
| `bun --filter @projects/local-store test`        | vitest run                         |
| `bun --filter @projects/local-store check-types` | tsc --build && tsc --noEmit -p src |

## Conventions

- **A store is collections plus a one-time migration.** Each package has a `createXStore(storage)` that makes its collections with `createRowCollection` (pass the row's arktype `schema`), runs `migrateLegacyKey` for every key it wrote before, and returns them. The app-wide instance is `perStorage(createXStore)`: one per localStorage, which in a test means one per test (the shared vitest setup gives each test a fresh localStorage).
- **The legacy migrations are deprecated, and closed to new callers.** `migrateLegacyKey`, each game's `legacy-storage.ts` reader and the old keys (`royalty:v1`, `workout-timer:v1`, `tic-tac-toe:stats` / `:side`) carry `@deprecated` naming the replacement (`createRowCollection`), so any use fails `typescript/no-deprecated`. Importing `./legacy-key` or a `legacy-storage` module fails `no-restricted-imports`. The current callers (each game's `storage.ts`, its reader and the tests that seed old saves) are `LEGACY_MIGRATION_CALLERS` in `oxlint.config.ts`. A new game has no old save: it starts on collections.
- **New storage keys, old keys read once.** Collections never reuse a legacy key name. The legacy key is removed only after its value was written into the collections; a write that throws leaves it for the next load.
- **Validate on load, trust writes.** `createRowCollection` drops stored rows that fail the schema and clears text TanStack DB can't read, before the collection loads it (TanStack DB would otherwise put the whole collection in an error state). Writes come from typed code and are not re-checked.
- **Copy fields out of rows you read.** `collection.toArray` / `get` add `$`-prefixed virtual props (`$synced`, `$origin`, …) to every row. Map each row to its domain type field by field (as `idle-rpg`'s `saveFromRows` does) so they never leak into app state or get spread back into a write.
- **Parse legacy text with arktype** (`type("string.json.parse").to(...)`), not hand-rolled `typeof` checks.
- `upsert` with an unchanged row writes nothing to storage.
