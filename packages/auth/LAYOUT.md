# packages/auth layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── index.ts                  # better-auth instance + exports
└── reserved-usernames.ts     # Reserved-name list + isReservedUsername (sign-up validation; + .test.ts)
```
