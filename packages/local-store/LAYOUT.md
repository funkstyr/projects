# packages/local-store layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── row-collection.ts   # createRowCollection (localStorage collection of rows keyed by `id`, arktype check on load), upsert/remove/replaceRows
├── browser-storage.ts  # browserStorage() (localStorage, or an in-memory stand-in on the server / blocked storage), perStorage(create), memoryStorage()
└── legacy-key.ts       # migrateLegacyKey: move a pre-collections blob in once, then remove its key
```
