# packages/spacetraders

SpaceTraders client game: session store (account and agent tokens in the browser) and the app shell. Built on `@projects/spacetraders-api` (generated SDK + query helpers). Consumed by `apps/web` and `apps/static` via subpath exports.

## Layout

```
src/
├── tsconfig.json                    # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── spacetraders-app.tsx             # Only top-level entry (subpath-exported); a stub re-exporting the session hooks for now
├── session/session-store.ts         # TanStack DB collections: spacetraders:account, :agents, :active, :credits; saveAgent, forgetAgent, recordCredits (newest 500 per agent), defaultSessionStore
├── session/session-store.test.ts    # Store behavior against memoryStorage()
├── session/activate-agent.ts        # Switch / forget an agent and drop only SpaceTraders queries from the QueryClient
├── session/use-session.ts           # useSession (live), useActivateAgent, useForget
├── test/fixture-fetch.ts            # fixtureFetch(...scenarios) serves recorded API responses (last match wins); loadFixture(name) reads fixtures/<name>.json
├── test/fixture-fetch.test.ts       # fixtureFetch behavior
└── styles.css                       # Tailwind @source for the package (exported as ./styles.css)
```

`fixtures/*.json` (outside `src/`) are recorded live API scenarios, `{ method, path, status, body }[]`, tokens scrubbed. `scripts/record-fixtures.ts` (`bun --filter @projects/spacetraders record-fixtures`) re-records them: it registers a public test agent with `SPACETRADERS_ACCOUNT_TOKEN`, plays a real session (minutes of game time) and skips steps it can't complete.

`fixtures/sell.json` and `fixtures/ship-with-food.json` are a hand-built pair, not recorded (the HQ market doesn't buy what the starting ship mines): use them together. `ship-with-food` is `ship` holding 2 FOOD; `sell` sells those 2 FOOD at the recorded market price and leaves the hold empty (agent credits = `my-agent` credits + totalPrice). Credits in other fixtures come from separate recordings and don't chain across files. `accountId` and `token` fields are scrubbed to `"<scrubbed>"`.

Domain code lives in duck folders under `src/`; `spacetraders-app.tsx` is the one top-level file.

## Subpath exports

`./spacetraders-app`, `./styles.css`.

## Gotchas

- API types come from `@projects/spacetraders-api/query`; never hand-write them.
- `SPACETRADERS_ACCOUNT_TOKEN` is for scripts only. It lives in the gitignored `packages/spacetraders/.env` (see `.env.example`) and never reaches the browser bundle.
- Switching or forgetting an agent removes every SpaceTraders query (`isSpaceTradersQueryKey`) and leaves other queries alone.

## Commands

| Command                                           | Purpose                            |
| ------------------------------------------------- | ---------------------------------- |
| `bun --filter @projects/spacetraders dev`         | tsdown --watch                     |
| `bun --filter @projects/spacetraders build`       | tsdown                             |
| `bun --filter @projects/spacetraders test`        | vitest run                         |
| `bun --filter @projects/spacetraders check-types` | tsc --build && tsc --noEmit -p src |
