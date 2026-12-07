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
└── styles.css                       # Tailwind @source for the package (exported as ./styles.css)
```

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
