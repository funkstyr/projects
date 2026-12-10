# packages/spacetraders

SpaceTraders client game: session store (account and agent tokens in the browser) and the app shell. Built on `@projects/spacetraders-api` (generated SDK + query helpers). Consumed by `apps/web` and `apps/static` via subpath exports.

## Layout

The file tree, with a line on each file, is in [LAYOUT.md](LAYOUT.md).

`fixtures/*.json` (outside `src/`) are recorded live API scenarios, `{ method, path, status, body }[]`, tokens scrubbed. `scripts/record-fixtures.ts` (`bun --filter @projects/spacetraders record-fixtures`) re-records them: it registers a public test agent with `SPACETRADERS_ACCOUNT_TOKEN`, plays a real session (minutes of game time) and skips steps it can't complete.

`fixtures/sell.json` and `fixtures/ship-with-food.json` are a hand-built pair, not recorded (the HQ market doesn't buy what the starting ship mines): use them together. `ship-with-food` is `ship` holding 2 FOOD; `sell` sells those 2 FOOD at the recorded market price and leaves the hold empty (agent credits = `my-agent` credits + totalPrice). `fixtures/survey.json` and `fixtures/extract-with-survey.json` are hand-built too, shaped from `extract.json` and the generated types: `survey` returns two surveys of X1-DG43-BE5F at 2026-12-07T18:00Z (SMALL expiring 18:15, MODERATE 18:30) with a 70 s cooldown; `extract-with-survey` extracts 5 IRON_ORE into an empty hold. Serve them with the ship in orbit at X1-DG43-BE5F (`atAsteroid`; e2e `shipAtAsteroid()`). `fixtures/siphon.json` is hand-built the same way: 7 HYDROCARBON into an empty hold, a 60 s cooldown from 18:00Z; serve it with the ship at the gas giant X1-DG43-C40 (`atGasGiant`; e2e `shipAtGasGiant()`). `fixtures/refine.json` is hand-built as well: it refines 30 IRON_ORE into 10 IRON (an assumed ratio: the API doesn't publish it) with a 30 s cooldown; serve it with an ore refinery fitted and 30 IRON_ORE held (`withModule` + `holding`; e2e `shipWithOreRefinery()`). `fixtures/systems.json` is hand-built: X1-DG43 (the HQ system, at -4210, 7310, its 94 waypoints from `system-waypoints`), X1-KV7 (500 away, 2 waypoints, its gate X1-KV7-I52), X1-QZ2 (508 away, the same shape, its gate X1-QZ2-I52), each of those two with its waypoint list (`/systems/<symbol>/waypoints`, built from its system's waypoints, so a spec that opens either system is answered), and a 404 for X1-NOPE. `fixtures/jump-gate.json` is hand-built (no gate was recorded): the recorded gate X1-DG43-I58 (under construction, a MARKETPLACE), its connections X1-KV7-I52 and X1-QZ2-I52, its construction (FAB_MATS 1200/4000, ADVANCED_CIRCUITRY 0/1200, QUANTUM_STABILIZERS 1/1) and its market's public lists (imports FAB_MATS and ADVANCED_CIRCUITRY). `fixtures/jump.json` is hand-built (no jump was recorded): a jump from X1-DG43-I58 to X1-KV7-I52 at 2026-12-07T18:00Z, arriving in orbit, a 100 s cooldown, 1 ANTIMATTER bought at 7200 (an assumed price) and the agent's credits after it; serve it with the ship at the gate (`atGate`; e2e `shipAtGate()`, and `jumpArrival()` for the gate it lands at). `fixtures/warp.json` is hand-built (no warp was recorded): a warp from X1-DG43-A1 to X1-KV7-A1 at 2026-12-07T18:00Z, in transit for 11m 49s (CRUISE, engine speed 36, 500 units: the estimate's formula), burning 500 of a 600 tank; serve it with a warp drive fitted (`withModule(ship, "MODULE_WARP_DRIVE_I")`) and the clock at 18:00Z, or the arrival refetch reloads the ship. `fixtures/chart.json` is hand-built (the recorded system has no uncharted waypoint): X1-DG43-BE5F served uncharted (only the UNCHARTED trait, no chart), and a Chart returning its recorded traits charted by the agent at 2026-12-07T18:00Z; serve it with the ship at the asteroid (`atAsteroid`; e2e `shipAtAsteroid()`). Credits in other fixtures come from separate recordings and don't chain across files. `accountId` and `token` fields are scrubbed to `"<scrubbed>"`.

Domain code lives in duck folders under `src/`; `spacetraders-app.tsx` is the one top-level file. `tsdown.config.ts` puts the modules that define arktype Types (`session-store.ts`, `price-book.ts`, `survey-store.ts`, `known-systems.ts`) in its own `session-schemas` chunk: the apps' arktype precompile (ADR 0013) refuses reads like `path.to` in a compiled module that imports arktype. A new module that imports arktype joins that group.

## Subpath exports

`./spacetraders-app`, `./styles.css`.

## Gotchas

- API types come from `@projects/spacetraders-api/query`; never hand-write them.
- `SPACETRADERS_ACCOUNT_TOKEN` is for scripts only. It lives in the gitignored `packages/spacetraders/.env` (see `.env.example`) and never reaches the browser bundle.
- Hosts must pass `navigate` (their router's navigate, basepath included) to `SpaceTradersProvider`: chart-mark clicks use it, and a full page load would drop the QueryClient and refetch every all-pages list.
- Hosts pass `search` (the route's query params, only string and number values) and `setSearch(patch, { replace })`. A DataTable with a `urlKey` keeps `<urlKey>.q`, `.sort` (`id` / `-id`), `.page` (from 2) and `.<facetId>` (comma-joined) there (the host merges patches into its raw search, so other params survive); keys of a table on the same page must differ. Bad values are ignored, never rewritten.
- `@tanstack/charts` is imported only by `*-plot.tsx` modules, each loaded with `React.lazy` inside a `PlotSlot` (the chart's aspect ratio while loading; "Chart unavailable" if the chunk fails) (`ui/chart-imports.test.ts` enforces it), so the library is its own chunk.
- Every SpaceTraders query is `meta: { silent: true }` (`myQuery`, `publicQuery`, `useAllPages`, `SILENT`): each screen shows its own errors, so the host's app-wide error toast skips them. A new query keeps that.
- Market prices are only in the API's answer while one of your ships is at the market. Every screen that loads a market calls `useRecordMarket`, so the price book fills as you play; it is shared by every agent and ignores rows from another server reset.
- Switching, connecting, disconnecting or forgetting the active agent removes every SpaceTraders query (`isSpaceTradersQueryKey`) and leaves other queries alone; forgetting another agent keeps them.

## Commands

| Command                                           | Purpose                            |
| ------------------------------------------------- | ---------------------------------- |
| `bun --filter @projects/spacetraders dev`         | tsdown --watch                     |
| `bun --filter @projects/spacetraders build`       | tsdown                             |
| `bun --filter @projects/spacetraders test`        | vitest run                         |
| `bun --filter @projects/spacetraders check-types` | tsc --build && tsc --noEmit -p src |
