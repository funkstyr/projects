# SpaceTraders client — design

Date: 2026-12-07
Status: approved 2026-12-07

## Intent

A playable client for [SpaceTraders](https://spacetraders.io), an API-only space trading game, built as a new project in the monorepo. It is first a **showcase**: a typed API client package generated from the game's OpenAPI spec, consumed by a UI built from tables with filters, details pages, and charts. It is second a real way to play the game.

## Goals

- `@projects/spacetraders-api`: a typed client generated with Hey API from the official OpenAPI spec. No hand-written API types anywhere in the repo.
- `@projects/spacetraders`: a game package where you play by clicking: connect an agent, fly ships, trade, mine, and run contracts.
- The three showcase shapes, each used where it fits the game:
  - **Tables with filters**: fleet, contracts, waypoints in a system, market goods, the agent leaderboard.
  - **Details pages**: ship, waypoint (with market and shipyard), contract, agent.
  - **Charts**: system map, market buy/sell spreads, your credits over time, the leaderboard.
- Reachable from the launcher and header in both `apps/static` and `apps/web`, like the other games.
- Usable at phone width, like the other games.

## Non-goals

- **Automation** (ships acting while the tab is closed). This is the stretch goal, below.
- Storing tokens on our server, or linking agents to app accounts.
- Covering every endpoint. Preview features such as scrap and repair are optional.
- Runtime validation of API responses. The generated types are trusted.

## Anti-goals

These would make it a failure even if it works:

- Hand-writing or copy-pasting types that the spec already defines.
- A UI that runs into the rate limit in normal play, or that shows 429s as errors.
- A token sent anywhere but `api.spacetraders.io`.
- Treating the weekly reset as a crash.

## Constraints (verified 2026-12-07)

- **Spec**: OpenAPI 3.0.1, version 2.3.0, in `SpaceTradersAPI/api-docs` at `reference/SpaceTraders.json`. It is split: it uses external `$ref`s to `../models/*.json`.
- **Server**: `https://api.spacetraders.io/v2`. It sends `access-control-allow-origin: *` and exposes the rate-limit headers, so the browser can call it directly with no proxy.
- **Rate limit**: 2 requests a second, bursts up to 30, counted per IP address. 429 responses carry `Retry-After`.
- **Reset**: weekly; the next one is 2026-12-13 13:00 UTC. `GET /` returns `resetDate` and `serverResets.next`. A reset wipes every agent and invalidates their tokens.
- **Auth** uses two bearer tokens:
  - An _account token_ is needed only for `POST /register`.
  - An _agent token_ is needed for every `/my/*` route.
  - Systems, waypoints, markets, shipyards, factions and agents can be read without a token.
- **Pagination**: list endpoints take `page` and `limit` (at most 20 a page) and return `meta`.
- **Hey API** is in initial development, so pin an exact version.
  - Its TanStack Query plugin generates `xOptions()`, `xInfiniteOptions()` (when a pagination param is detected), `xMutation()` and `xQueryKey()`.
  - Auth is set with `client.setConfig({ auth })`. A custom `fetch` can also be passed through `setConfig`.
  - Output files end in `.gen.ts`.
  - It does not document whether it resolves multi-file `$ref`s.
- **Repo**:
  - The `browserPreset()` tsdown preset only uses top-level `src/*` files as entries.
  - `check:exports` requires every top-level `src` file to be exported or listed in `unexported`.
  - Coverage exempts `**/*.gen.ts`.
  - knip, oxlint and oxfmt have no ignore rule for generated code yet.
  - E2E has no network mocking today.
  - core-ui has no table or chart component.

## Approaches considered (client codegen)

| Approach                            | Trade-off                                                                                                                                               | Picked                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| **Hey API** + TanStack Query plugin | Generates SDK functions plus `queryOptions`/`mutationOptions`, which matches the repo's `orpc.x.queryOptions()` usage. It ships a small runtime client. | **Yes**, chosen by the user |
| openapi-typescript + openapi-fetch  | Types only, so the output is smallest. Every query and mutation option would be hand-written, which weakens the codegen story.                          | No                          |
| Orval                               | Generates React Query hooks and MSW mocks. Hooks clash with the repo's options-object pattern, and the output is heavier.                               | No                          |

The user also chose click-only play for now, with automation as a stretch goal, over building automation first.

## Design

### `packages/spacetraders-api`

- **Spec pipeline**: a `spec:update` script fetches `api-docs` at a pinned commit, bundles it into one file, and writes `spec/spacetraders.json`. The bundled spec is committed. Bundling uses `@redocly/cli bundle`, unless Hey API is shown to resolve the split refs itself.
- **Codegen**: a `generate` script runs `openapi-ts` with `openapi-ts.config.ts`, from the committed spec into `src/gen/`:
  - plugins: types, SDK, `@hey-api/client-fetch`, `@tanstack/react-query`
  - The output is committed. Because it sits in a subfolder, `check:exports` and the tsdown entries ignore it, and `*.gen.ts` keeps it out of coverage.
  - Add `src/gen/**` to the oxlint and oxfmt ignores, and add a knip exception.
- **Top-level `src` files**, each a subpath export:
  - `client.ts`: configures the generated client.
    - Base URL.
    - `auth` from a token getter that the app sets.
    - A rate-limited `fetch`: a token bucket at 2 a second with a burst of 30. On a 429 it waits for `Retry-After` and retries.
  - `sdk.ts`: re-exports the SDK and types. It is **server-safe**, with no React, so a later Worker can use it.
  - `query.ts`: re-exports the generated TanStack Query options.
  - `rate-limit.ts`: a pure token bucket with unit tests.
- **Drift check**: CI fails if regenerating from the committed spec changes `src/gen/`.

### `packages/spacetraders` (the game)

- **Connect screen**:
  - Paste an agent token.
  - Or paste an account token, choose a callsign and faction, and register a new agent.
- **Session**:
  - Each player brings their own account token, generated on spacetraders.io. It is stored in a `local-store` row (`spacetraders:account`), so after each weekly reset they can register a new agent without pasting it again. A "forget" control clears it.
  - Agent tokens are stored in a `local-store` row collection (`spacetraders:agents`). Each row holds the agent symbol, token, and the `resetDate` it belongs to. One row is active.
  - When `GET /` reports a newer `resetDate`, or `/my/agent` returns 401, the agent is marked as wiped. The UI says so and offers to register again. This is not shown as an error.
- **Server state** goes through TanStack Query using the generated options; nothing from the API is mirrored into local-store.
  - Ship mutations return the new nav, fuel, cargo and cooldown. Use those with `setQueryData`, so the UI updates without a refetch.
  - `local-store` holds only the session and a local history of credits for the chart. That history is sampled whenever `/my/agent` is fetched.
- **Timers**: transit arrival and extraction cooldowns are countdowns computed from the timestamps the API returns. When one ends, the affected queries are invalidated once.
- **Screens and routes** (all under `/spacetraders`):
  - **Overview**: agent, credits, credits chart, active contracts, reset countdown.
  - **Fleet** table, filtered by role, status and system, opening **Ship** details.
    - Ship actions: orbit, dock, navigate (pick a waypoint, set flight mode), refuel, extract, sell or jettison cargo.
    - Ship panels: nav countdown, cargo and fuel meters.
  - **Contracts** table, opening **Contract** details: accept, deliver, fulfill, with progress.
  - **System** (`/spacetraders/systems/$systemSymbol`; the first version links only to systems where you have ships or your HQ):
    - A map chart of waypoints, with your ships overlaid.
    - A waypoints table filtered by type and trait, opening **Waypoint** details.
    - **Waypoint** details: the market (goods table, buy and sell, a spread chart) and the shipyard (buy a ship).
  - **Agents**: the public leaderboard table and chart, opening **Agent** details.
- **Wiring** follows the existing games:
  - game-shell page components for each screen.
  - Thin route files in both apps.
  - `LINKS` and a `ProjectsGrid` card in both apps.
  - Both apps already provide a `QueryClient`.

### Phase 2: moving between systems

This is part of the project, not the stretch goal. It is built after the single-system version works. The first version does not build it, but it must not prevent it:

- Every system and waypoint route is keyed by symbol from the start.
- No code assumes "the HQ system".

Phase 2 adds:

- Jump and warp ship actions.
- Jump-gate details on the waypoint page.
- A system picker, plus a galaxy map chart of systems, paged from `GET /systems`.

### Testing

- Unit tests (Vitest):
  - Rate limiter, including burst, refill and `Retry-After`.
  - Reset detection.
  - Countdown math.
  - Session store against `memoryStorage()`.
- **Recording fixtures**:
  - A `record-fixtures` script in the game package registers a fresh agent on the live server, plays a short scripted session, and writes the responses with tokens scrubbed. The session covers orbit, navigate, dock, refuel, extract, sell, and accept and deliver a contract.
  - It reads the account token from `SPACETRADERS_ACCOUNT_TOKEN`, set in the gitignored `packages/spacetraders/.env`. Add the name with an empty value to a committed `.env.example`.
  - The variable is script-only and never `VITE_`-prefixed, so it can't reach a bundle.
  - Agents it creates are public and wiped at the next reset. Record all fixtures in one run, so they come from a single reset.
- Component tests use **recorded fixtures**: real responses captured once, with tokens scrubbed, and committed under the game package. The generated client is pointed at a fake `fetch`.
- E2E (`apps/e2e/tests/spacetraders/`) serves the same fixtures with `page.route`. This is the repo's first network mocking in e2e. It covers: connect, open a ship, navigate, see the countdown, and sell at a market. No e2e test hits the live API.

### Stretch: automation

- Ships keep working while the tab is closed.
- This would likely be a Durable Object in `rooms-worker` with its own token storage and alarms, reusing the server-safe `sdk.ts`.
- It is out of scope here, but the split between `sdk.ts` and `query.ts`, and keeping ship actions as plain SDK calls, keep it possible.

## Calls I made (correct any of these)

1. **Table library**: TanStack Table (headless), styled with core-ui. It is a new catalog dependency.
2. **Chart library**: TanStack Charts (`@tanstack/charts`, 1.5.0 as of 2026-12-07), chosen by the user.
   - Use the React adapter from `@tanstack/charts/react`, not the legacy `@tanstack/react-charts` compatibility package.
   - It is SVG by default. Use the Canvas entry (`@tanstack/charts/react/canvas`) for the dense maps, such as the phase-2 galaxy of about 7k systems.
   - It is a new catalog dependency, styled to the `dataviz` skill's guidance.
3. The bundled spec and the generated code are **committed**, not generated at build time. That way a rebuild never depends on GitHub, and PR diffs show API changes.
4. Account and agent tokens are stored in plain localStorage, the same trust level as other browser saves. The user decided this.
5. Each screen gets its own route in both apps, rather than one route with internal tabs, so details pages have shareable URLs.
6. Recorded fixtures for tests, rather than mocks generated from the spec.
7. **Table and chart primitives live in the game package**, not core-ui, so other games' bundles don't carry TanStack Charts or TanStack Table. Promote them to core-ui if a second project needs them.
8. **Leaderboard**: the chart uses the top-N `leaderboards` from `GET /`, which costs one request. The Agents table pages through `GET /agents` on the server side, one page at a time, with no filtering across all pages.
9. **Filters**:
   - Small lists (fleet, contracts, a system's waypoints, market goods) are fetched in full and filtered in the browser.
   - Waypoints use the API's `type` and `traits` filters where they exist.
   - Large lists (all systems, all agents) page on the server and are not filtered across pages.
10. **Rate limit is per tab.** Two open tabs can exceed it, and the 429 retry absorbs that. Coordinating across tabs isn't worth it for normal play.

## Left to the builder

- Whether Hey API resolves the split refs, which would make the bundling step unnecessary.
- The exact Hey API and Redocly versions to pin.
- Page and component layout inside the game package (duck folders per `house-style`).
- Which preview features to include, if any.
- Visual design of the map and charts, within the `dataviz` guidance.
