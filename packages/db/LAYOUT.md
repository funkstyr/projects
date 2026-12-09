# packages/db layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── index.ts          # Client + schema re-exports
├── migrate.ts        # migrateDatabase: drizzle migrator against any libsql URL (server container start)
├── test-migrate.ts   # Applies the migration SQL to a fresh libsql client in tests
├── migrations/       # drizzle-kit output (generated; never hand-edit)
└── schema/
    ├── auth.ts       # better-auth tables
    └── room.ts       # Rooms, Room members, Room events
drizzle.config.ts     # drizzle-kit config (driver, schema path, out dir)
```
