# SpaceTraders Client (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Play SpaceTraders within one system from the projects apps. It runs on a typed client that Hey API generates from the official OpenAPI spec.

**Architecture:**

- `@projects/spacetraders-api` commits a bundled spec and the Hey API output, and adds a configured client with a rate-limited `fetch`.
- `@projects/spacetraders` is the game UI. It holds the session in `local-store`, reads server state with TanStack Query using the generated options, and renders tables (TanStack Table) and charts (TanStack Charts).
- game-shell wraps the game's screens in pages. Thin routes in `apps/static` and `apps/web` mount them.

**Tech Stack:** Bun, tsdown, Vitest + jsdom, `@hey-api/openapi-ts` (pinned exact), `@redocly/cli` (bundling), `@tanstack/react-query`, `@tanstack/react-table`, `@tanstack/charts`, `@projects/local-store` (TanStack DB), arktype, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-spacetraders-client-design.md`. Phase 2 (moving between systems) and the automation stretch goal get their own plans.

## Global Constraints

- The API base URL is `https://api.spacetraders.io/v2`. A token is never sent to any other origin.
- Rate limit: 2 requests a second, bursts up to 30. A 429 waits for `Retry-After`, then retries, up to 3 times.
- List endpoints: `limit` is at most 20, and `page` starts at 1.
- No hand-written types for API shapes. Import them from `@projects/spacetraders-api/*`.
- Pin `@hey-api/openapi-ts` to an exact version (no caret) in the root `workspaces.catalog`. Add every new shared dependency through the catalog.
- Generated code lives in `packages/spacetraders-api/src/gen/`, with file names ending in `.gen.ts`. It is committed and never edited by hand.
- `SPACETRADERS_ACCOUNT_TOKEN` is used only by scripts, never with a `VITE_` prefix. It lives in the gitignored `packages/spacetraders/.env`, and `.env.example` lists it with an empty value.
- localStorage keys: `spacetraders:account`, `spacetraders:agents`, `spacetraders:active`, `spacetraders:credits`.
- Every system and waypoint route is keyed by symbol. No code assumes the HQ system, so phase 2 isn't blocked.
- Routes live under `/spacetraders` in both apps. The header label is `SpaceTraders`.
- Follow `house-style`:
  - duck folders
  - file-size limits
  - every top-level `src` file is exported or listed in `package.json#unexported`
- Commits carry no Claude attribution or co-author trailers.

## Review Focus

1. **Switching agents or forgetting a token:** no data from the previous agent shows. Every SpaceTraders query is removed when the token changes (Task 4).
2. **Reset mid-session:** a 401 from `/my/*`, or a newer `resetDate` from `GET /`, shows the "wiped" state.
   - It must not show an error toast.
   - It must not retry in a loop.
   - Covered in Task 5.
3. **A countdown that has already ended on load** (for example, arrival was in the past): the UI treats the ship as arrived, invalidates once, and does not loop (Task 7).
4. **Game-rule errors** ("ship is not docked", "insufficient credits") show the API's `error.message` next to the action. The cached ship is left unchanged (Tasks 11 and 13).
5. **A burst of reads**, such as a system's waypoints across several pages plus markets, gets queued and never shows a 429 to the user (Task 2).

---

## File Structure

```
packages/spacetraders-api/
  CLAUDE.md, package.json, tsconfig.json, src/tsconfig.json, tsdown.config.ts, vitest.config.ts
  openapi-ts.config.ts          # Hey API job: spec/spacetraders.json -> src/gen
  scripts/update-spec.ts        # fetch api-docs @ pinned commit, redocly bundle -> spec/
  spec/spacetraders.json        # bundled spec (committed)
  src/gen/**.gen.ts             # Hey API output (committed)
  src/lib/rate-limit.ts         # token bucket + rateLimitedFetch
  src/lib/configure.ts          # configureSpaceTraders, apiErrorMessage
  src/sdk.ts                    # entry: server-safe (types, SDK, configure)
  src/query.ts                  # entry: browser (sdk.ts + TanStack Query options + key helpers)
packages/spacetraders/
  CLAUDE.md, package.json, configs, .env.example, src/styles.css
  scripts/record-fixtures.ts
  fixtures/*.json               # recorded responses, tokens scrubbed
  src/spacetraders-app.tsx      # the ONLY entry: provider + every screen
  src/test/fixture-fetch.ts     # test helper
  src/session/  src/nav/  src/time/  src/ui/
  src/overview/ src/fleet/ src/contracts/ src/system/ src/agents/
packages/game-shell/src/spacetraders-page.tsx   (+ export, launcher card, art)
apps/{static,web}/src/routes/spacetraders*.tsx  (10 thin route files each)
apps/e2e/tests/spacetraders/*.spec.ts
```

**Why there is one entry in each package:** the tsdown preset doesn't split chunks, so every entry inlines its own copy of the modules it imports.

- **Game package:** two entries would each make their own session collections over the same localStorage key, and those copies wouldn't sync. So the game has exactly one entry.
- **API package:** `sdk.ts` and `query.ts` each hold their own Hey API `client`. A consumer must import from one of them only. The browser uses `query.ts`, and a later Worker would use `sdk.ts`.

---

### Task 1: Spec pipeline and generated client package

**Files:**

- Create: `packages/spacetraders-api/{package.json,CLAUDE.md,tsconfig.json,src/tsconfig.json,tsdown.config.ts,vitest.config.ts,openapi-ts.config.ts,scripts/update-spec.ts,spec/spacetraders.json,src/gen/**}`
- Modify:
  - root `package.json`: catalog entries for `@hey-api/openapi-ts` (exact), `@redocly/cli`, `@tanstack/react-table` and `@tanstack/charts`, plus a `check:spacetraders-gen` script added to `check`.
  - `oxlint.config.ts` and `.oxfmtrc.json`: add `packages/spacetraders-api/src/gen/**` and `packages/spacetraders-api/spec/**` to their ignore patterns.
  - `knip.jsonc`: a workspace entry that ignores `src/gen/**`.
  - root `CLAUDE.md`: the layout line and the `check:spacetraders-gen` row.
- Test: `packages/spacetraders-api/src/gen.test.ts`

**Interfaces:**

- Produces:
  - `spec/spacetraders.json`: one file with no external `$ref`s.
  - `src/gen/` containing `types.gen.ts`, `sdk.gen.ts`, `client.gen.ts`, `@tanstack/react-query.gen.ts`, and `client/` (the bundled fetch client).
  - Package scripts `spec:update` and `generate`, plus `check-gen`, which runs `generate` and then `git diff --exit-code src/gen spec`.

- [ ] **Step 1: Scaffold the package.**
  - Copy tic-tac-toe's config files.
  - `package.json` name: `@projects/spacetraders-api`.
  - Dependencies: `@tanstack/react-query` (catalog).
  - devDependencies: as tic-tac-toe, plus `@hey-api/openapi-ts` and `@redocly/cli`.
  - Peer dependency: `react`.
  - Exports `./sdk` and `./query` are added in Task 3.
- [ ] **Step 2: Write `scripts/update-spec.ts`.**
  - `const API_DOCS_COMMIT = "<sha>"`: set it to the current `main` SHA of `SpaceTradersAPI/api-docs`.
  - Download `https://codeload.github.com/SpaceTradersAPI/api-docs/tar.gz/<sha>` into a fresh temp dir.
  - Run `redocly bundle reference/SpaceTraders.json -o <pkg>/spec/spacetraders.json --ext json`.
  - Check that the output has no `"$ref": "../` left.
- [ ] **Step 3: Run it.** Command: `bun --filter @projects/spacetraders-api spec:update`. Expected: `spec/spacetraders.json` exists, and `grep -c '"\$ref": "\.\./' spec/spacetraders.json` prints `0`.
- [ ] **Step 4: Write `openapi-ts.config.ts`.** `defineConfig({ input: "./spec/spacetraders.json", output: "./src/gen", plugins: ["@hey-api/typescript", "@hey-api/sdk", { name: "@hey-api/client-fetch", throwOnError: true }, "@tanstack/react-query"] })`. If the installed version names the throw option differently, use its equivalent for throwing on errors.
- [ ] **Step 5: Generate.** Command: `bun --filter @projects/spacetraders-api generate`. Expected: `src/gen/@tanstack/react-query.gen.ts` contains `getMyShipsOptions` and `navigateShipMutation`. If the names differ, record the actual ones in the package `CLAUDE.md`. Later tasks use whatever the generator emits; the names in this plan follow its documented pattern.
- [ ] **Step 6: Write a smoke test, `gen.test.ts`.**
  - `getStatusOptions().queryKey[0]._id === "getStatus"`
  - `typeof navigateShip === "function"`
  - `typeof getMyShipsOptions === "function"`
- [ ] **Step 7: Wire the ignores, knip, the catalog, `check:spacetraders-gen` and the `CLAUDE.md` files.** Run `bun lint && bun format && bun knip && bun check:claude-md && bun check:spacetraders-gen`. Expected: all pass.
- [ ] **Step 8: Commit.** Message: `feat(spacetraders-api): bundle the SpaceTraders spec and generate a Hey API client`

### Task 2: Rate-limited fetch

**Files:**

- Create: `packages/spacetraders-api/src/lib/rate-limit.ts`
- Test: `packages/spacetraders-api/src/lib/rate-limit.test.ts`

**Interfaces:**

- Produces:
  - `type Clock = { now(): number; sleep(ms: number): Promise<void> }`
  - `createTokenBucket(options: { perSecond: number; burst: number; clock: Clock }): { take(): Promise<void> }`
  - `rateLimitedFetch(base: typeof fetch, options?: { perSecond?: number; burst?: number; maxRetries?: number; clock?: Clock }): typeof fetch`. Defaults: 2, 30, 3, real clock.

- [ ] **Step 1: Write failing tests**, each against a fake clock that advances on `sleep`:
  - `"lets a burst of 30 through without waiting"`: 30 `take()` calls resolve and the clock still reads 0.
  - `"waits 500ms per request after the burst"`: the 31st `take()` resolves at 500, and the 32nd at 1000.
  - `"refills while idle"`: after a burst, `clock.sleep(15_000)`, then 30 more resolve with no wait.
  - `"retries a 429 after Retry-After seconds"`: base returns 429 with `Retry-After: 2`, then 200. The result is 200, the clock reads ≥ 2000, and base was called 2 times.
  - `"gives up after maxRetries and returns the 429"`: base always returns 429. Base is called 4 times and the status is 429.
  - `"falls back to 1s when Retry-After is missing or not a number"`.
- [ ] **Step 2: Run the tests and see them fail.** Command: `bun --filter @projects/spacetraders-api test -- src/lib/rate-limit.test.ts`. Expected: they fail because the module is missing.
- [ ] **Step 3: Implement it.** The bucket refills continuously at `perSecond` up to `burst`. `take()` awaits `clock.sleep` for the shortfall. Each attempt, retries included, calls `take()`.
- [ ] **Step 4: Run the tests and see them pass.** Same command. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(spacetraders-api): token-bucket fetch with 429 Retry-After retries`

### Task 3: Configured client entries

**Files:**

- Create: `packages/spacetraders-api/src/lib/configure.ts`, `src/sdk.ts`, `src/query.ts`
- Modify: `packages/spacetraders-api/package.json` exports `./sdk` and `./query`
- Test: `packages/spacetraders-api/src/lib/configure.test.ts`

**Interfaces:**

- Consumes: `rateLimitedFetch` (Task 2) and the generated `client` (Task 1).
- Produces, from `./sdk` and from `./query`:
  - `SPACETRADERS_BASE_URL = "https://api.spacetraders.io/v2"`
  - `configureSpaceTraders(options: { getToken: () => string | undefined; fetch?: typeof fetch }): void`. It sets `baseUrl`, sets `auth: () => getToken()`, and sets `fetch: rateLimitedFetch(options.fetch ?? globalThis.fetch)`.
  - `apiErrorMessage(error: unknown): string`. It returns SpaceTraders' `{ error: { message } }` when present, otherwise the `Error` message, otherwise `"Something went wrong talking to SpaceTraders."`
  - `apiErrorCode(error: unknown): number | undefined`. It returns `error.code`, or the HTTP status when that is all there is.
  - Re-exports of every generated type and SDK function.
- Produces, from `./query` only:
  - the generated `*Options`, `*InfiniteOptions`, `*Mutation` and `*QueryKey` helpers
  - `isSpaceTradersQueryKey(key: readonly unknown[]): boolean`, which is true when `key[0]` is an object whose `baseUrl === SPACETRADERS_BASE_URL`

- [ ] **Step 1: Write failing tests** with a recording fake `fetch`:
  - `"sends Authorization only when a token is set"`
  - `"calls the v2 base URL"`
  - `"public reads work with no token"`
  - `apiErrorMessage` with these inputs: an API error body `{ error: { message: "Ship is not docked", code: 4214 } }`, an `Error`, and `undefined`
  - `isSpaceTradersQueryKey` on `getMyShipsQueryKey()` returns true, and on `["lobby"]` returns false
- [ ] **Step 2: Run the tests and see them fail.** Command: `bun --filter @projects/spacetraders-api test -- src/lib/configure.test.ts`
- [ ] **Step 3: Implement `configure.ts`, `sdk.ts` and `query.ts`, then add the exports.**
- [ ] **Step 4: Run the checks.** Command: `bun --filter @projects/spacetraders-api test && bun --filter @projects/spacetraders-api build && bun check:exports`. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(spacetraders-api): configured client with sdk and query entries`

### Task 4: Game package and session store

**Files:**

- Create:
  - `packages/spacetraders/` (scaffold like tic-tac-toe, plus `CLAUDE.md`, `.env.example`, `src/styles.css`)
  - `src/session/session-store.ts`
  - `src/session/use-session.ts`
  - `src/spacetraders-app.tsx` (stub)
- Modify: root `CLAUDE.md` layout
- Test: `src/session/session-store.test.ts`

**Interfaces:**

- Consumes: `configureSpaceTraders` and `isSpaceTradersQueryKey` from `@projects/spacetraders-api/query`.
- Produces:
  - `type AgentRow = { id: string /* agent symbol */; token: string; resetDate: string; wiped: boolean }`
  - `type AccountRow = { id: "account"; token: string }`
  - `type ActiveRow = { id: "active"; agentSymbol: string }`
  - `type CreditSample = { id: string /* ISO time */; agentSymbol: string; credits: number }`
  - `createSessionStore(storage: StorageApi): SessionStore`, with collections `account` (`spacetraders:account`), `agents` (`spacetraders:agents`), `active` (`spacetraders:active`) and `credits` (`spacetraders:credits`)
  - `saveAgent(store, row: AgentRow): void`, which also makes that agent active
  - `forgetAgent(store, symbol): void`
  - `setAccountToken(store, token): void`
  - `forgetAccount(store): void`
  - `activeAgent(store): AgentRow | undefined`
  - `markWiped(store, symbol): void`
  - `recordCredits(store, sample: Omit<CreditSample, "id">, now: Date): void`, which keeps the newest 500 samples per agent
  - `useSession(): { account?: AccountRow; agent?: AgentRow; agents: AgentRow[] }`, live through `@tanstack/react-db`
  - `useActivateAgent()` and `useForget()`. Both clear the cache with `queryClient.removeQueries({ predicate: q => isSpaceTradersQueryKey(q.queryKey) })`, then update the store.

- [ ] **Step 1: Write failing tests** against `memoryStorage()`:
  - `"saveAgent stores and activates"`
  - `"forgetAgent of the active agent leaves none active"`
  - `"account token round-trips and forgetAccount clears it"`
  - `"recordCredits keeps the newest 500 per agent"`
  - `"rows failing the schema are dropped on load"`
  - `"switching agents removes only SpaceTraders queries"`: seed a `QueryClient` with a SpaceTraders key and a `["lobby"]` key, call the activate function, and expect only `["lobby"]` to remain. This pins Review Focus 1.
- [ ] **Step 2: Run the tests and see them fail.** Command: `bun --filter @projects/spacetraders test -- src/session`
- [ ] **Step 3: Implement it** with `createRowCollection` and `perStorage`, following `packages/tic-tac-toe/src/storage.ts`. The schemas are arktype `Type`s built from static values (ADR 0013).
- [ ] **Step 4: Run the tests and see them pass.** Same command.
- [ ] **Step 5: Commit.** Message: `feat(spacetraders): session store for account and agent tokens`

### Task 5: Reset detection

**Files:**

- Create: `src/session/reset.ts`, `src/session/use-server-status.ts`
- Test: `src/session/reset.test.ts`

**Interfaces:**

- Consumes: `getStatusOptions`, `getMyAgentOptions` and `apiErrorCode`.
- Produces:
  - `agentState(agent: AgentRow | undefined, serverResetDate: string | undefined, myAgentError: unknown): "none" | "active" | "wiped"`. The result is `wiped` when `agent.wiped` is set, when `serverResetDate > agent.resetDate`, or when `apiErrorCode(myAgentError)` is 401.
  - `useServerStatus()`. It returns `{ resetDate, nextReset, leaderboards }` from `GET /`, with `staleTime` set to 5 minutes.
  - `/my/*` queries use `retry: (n, e) => apiErrorCode(e) !== 401 && n < 2` and `meta: { silent: true }`. The `meta` stops `apps/web`'s QueryCache `onError` toast; the `apps/web` change is in Task 15.

- [ ] **Step 1: Write failing tests:**
  - `"no agent → none"`
  - `"same resetDate → active"`
  - `"newer server resetDate → wiped"`
  - `"401 → wiped"`
  - `"500 → active (transient)"`
  - `"a retry predicate never retries 401"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Command: `bun --filter @projects/spacetraders test -- src/session/reset.test.ts`
- [ ] **Step 3: Commit.** Message: `feat(spacetraders): detect a weekly reset as a wiped agent`

### Task 6: Recorded fixtures and the fixture fetch

**Files:**

- Create: `packages/spacetraders/scripts/record-fixtures.ts`, `fixtures/*.json`, `src/test/fixture-fetch.ts`
- Test: `src/test/fixture-fetch.test.ts`

**Interfaces:**

- Produces:
  - Fixture file format, one file per scenario: `type Fixture = { method: string; path: string /* after /v2, query string included */; status: number; body: unknown }[]`.
  - Scenarios:
    - `register`, `status`, `my-agent`, `my-ships`, `ship`
    - `orbit`, `navigate`, `dock`, `refuel`, `extract`, `sell`
    - `contracts`, `accept-contract`
    - `system-waypoints` (every page), `waypoint`, `market`, `shipyard`
    - `agents-page-1`, `agent`
    - `error-not-docked`, `error-401`
  - `fixtureFetch(...scenarios: Fixture[]): typeof fetch`. It matches on method and path. The last match wins. An unmatched call throws `Error("No fixture for <METHOD> <path>")`.
  - `loadFixture(name: string): Fixture`

- [ ] **Step 1: Write `record-fixtures.ts`.**
  - It reads `SPACETRADERS_ACCOUNT_TOKEN` with `Bun.env` and exits with a clear message if it's unset.
  - It registers the callsign `PRJ-FX-<base36 time>` with the `COSMIC` faction.
  - It plays the starting command ship: orbit, navigate to the nearest `ENGINEERED_ASTEROID`, wait for arrival, extract, navigate back to the HQ market, dock, sell, refuel.
  - It accepts the starting contract, then reads the system waypoints, a market and a shipyard, plus the first page of agents and one agent.
  - It captures `error-not-docked` by trying to sell while in orbit. It captures `error-401` with a bad token.
  - Every request goes through `rateLimitedFetch`.
  - It replaces every `token` field and `Authorization` value with `"<scrubbed>"`.
  - deliver and fulfill are recorded only if the cargo it mined matches the contract. Otherwise the script logs that it skipped them.
- [ ] **Step 2: Record.**
  - The user puts the token in `packages/spacetraders/.env`.
  - Command: `bun --filter @projects/spacetraders record-fixtures`.
  - Expected: the files exist, and `grep -rL "<scrubbed>" fixtures/register.json` prints nothing.
  - **This step stops if the token is unset. Ask the user.**
- [ ] **Step 3: Write failing tests for `fixtureFetch`:**
  - `"serves the recorded body and status"`
  - `"throws naming the unmatched request"`
  - `"a later scenario overrides an earlier one for the same request"`
- [ ] **Step 4: Implement it, then run the tests and see them pass.** Command: `bun --filter @projects/spacetraders test -- src/test`
- [ ] **Step 5: Commit.** Message: `test(spacetraders): recorded API fixtures and a fixture fetch`. Before committing, check that no token is in the diff: `git diff --cached | grep -E "eyJ[a-zA-Z0-9_-]{20,}"` should print nothing.

### Task 7: Countdowns

**Files:**

- Create: `src/time/countdown.ts`, `src/time/use-countdown.ts`
- Test: `src/time/countdown.test.ts`, `src/time/use-countdown.test.tsx`

**Interfaces:**

- Produces:
  - `remainingMs(until: string, now: number): number`. The result is clamped at 0.
  - `formatRemaining(ms: number): string`. Examples: `"0s"`, `"45s"`, `"3m 05s"`, `"1h 02m"`.
  - `useCountdown(until: string | undefined, onEnd: () => void): { ms: number; label: string; done: boolean }`. It ticks every second. It calls `onEnd` exactly once per `until`, including when `until` is already past on mount.

- [ ] **Step 1: Write failing tests with fake timers:**
  - the four format cases above
  - `"clamps the past to 0"`
  - `"calls onEnd once when it reaches 0"`
  - `"already past on mount: onEnd once, no repeat on rerender"`. This pins Review Focus 3.
  - `"a new until re-arms onEnd"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Command: `bun --filter @projects/spacetraders test -- src/time`
- [ ] **Step 3: Commit.** Message: `feat(spacetraders): countdowns for transit and cooldowns`

### Task 8: Navigation seam, provider and connect screen

**Files:**

- Create:
  - `src/nav/paths.ts`
  - `src/nav/link-context.tsx`
  - `src/session/connect-screen.tsx`
  - `src/session/session-gate.tsx`
  - `src/spacetraders-provider.tsx`, which is re-exported from `spacetraders-app.tsx` and listed in `unexported`
- Test: `src/nav/paths.test.ts`, `src/session/connect-screen.test.tsx`, `src/session/session-gate.test.tsx`

**Interfaces:**

- Produces:
  - `type StPath = { to: "overview" } | { to: "fleet" } | { to: "ship"; shipSymbol: string } | { to: "contracts" } | { to: "contract"; contractId: string } | { to: "system"; systemSymbol: string } | { to: "waypoint"; systemSymbol: string; waypointSymbol: string } | { to: "agents" } | { to: "agent"; agentSymbol: string }`
  - `href(path: StPath): string`, which returns `/spacetraders`, `/spacetraders/fleet`, `/spacetraders/fleet/$shipSymbol`, `/spacetraders/contracts`, `/spacetraders/contracts/$contractId`, `/spacetraders/systems/$systemSymbol`, `/spacetraders/systems/$systemSymbol/$waypointSymbol`, `/spacetraders/agents` or `/spacetraders/agents/$agentSymbol`. Segments are URI-encoded.
  - `type RenderLink = (props: { href: string; className?: string; children: React.ReactNode }) => React.ReactElement`
  - `StLink({ path, className, children })`, which uses `RenderLink` from context
  - `SpaceTradersProvider({ renderLink, fetch?, children })`. It calls `configureSpaceTraders({ getToken: () => activeAgent(store)?.token, fetch })` once, then provides the link context.
  - `SessionGate({ children })`. It renders `ConnectScreen` for the `none` state, a wiped notice for `wiped`, and the children for `active`.
    - The wiped notice reads: "Your agent <SYMBOL> was wiped in the <date> reset." It has a "Register a new agent" button.
  - `ConnectScreen`:
    - an agent-token field, which validates with `GET /my/agent`
    - or an account-token field with callsign (3–14 characters, A–Z, 0–9, `-` and `_`) and faction, which calls `POST /register` with that token as Bearer
    - if an account token is already stored, the field is prefilled, with a "Forget" button next to it

- [ ] **Step 1: Write failing tests:**
  - every `href` case, including `"encodes symbols"`
  - Connect, against `fixtureFetch`:
    - `"pasting a valid agent token saves and activates it"`
    - `"register with account token saves the account and the new agent"` (uses `register`)
    - `"a 401 token shows 'That token was not accepted' and saves nothing"` (uses `error-401`)
    - `"callsign outside 3–14 chars is refused before any request"`
  - Gate: one test per state
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Command: `bun --filter @projects/spacetraders test -- src/nav src/session`
- [ ] **Step 3: Commit.** Message: `feat(spacetraders): connect an agent by token or register one`

### Task 9: Table and chart primitives

**Files:**

- Create: `src/ui/data-table.tsx`, `src/ui/filter-bar.tsx`, `src/ui/chart-frame.tsx`
- Modify: `packages/spacetraders/package.json`, adding `@tanstack/react-table` and `@tanstack/charts`
- Test: `src/ui/data-table.test.tsx`, `src/ui/chart-frame.test.tsx`

**Interfaces:**

- Produces:
  - `DataTable<T>({ data, columns, getRowHref?, emptyText, filters? })`:
    - `columns` is a `ColumnDef<T>[]`.
    - It renders a semantic `<table>` with sortable headers, using `aria-sort` and buttons.
    - When `getRowHref` is set, the first cell of each row becomes an `StLink`.
    - Below the `sm` breakpoint the table stacks into cards (label and value pairs).
  - `type Filter<T> = { id: string; label: string; options: { value: string; label: string }[]; match: (row: T, value: string) => boolean }`
  - `FilterBar`, which renders core-ui `Select`s and keeps state in the table
  - `ChartFrame({ title, description, children })`:
    - a `figure` with a `figcaption`, and an `aria` label/description that it passes through to TanStack Charts
    - colours from CSS variables, defined in `styles.css` per the `dataviz` skill's palette, with light and dark variants

- [ ] **Step 1: Write failing tests:**
  - `"sorts by a column on header click and sets aria-sort"`
  - `"filter narrows rows and shows emptyText when none match"`
  - `"rows link via getRowHref"`
  - `"ChartFrame exposes its title as the accessible name"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Command: `bun --filter @projects/spacetraders test -- src/ui`
- [ ] **Step 3: Commit.** Message: `feat(spacetraders): data table, filters and chart frame`

### Task 10: Overview screen

**Files:**

- Create: `src/overview/overview-screen.tsx`, `src/overview/credits-chart.tsx`, `src/overview/use-record-credits.ts`
- Test: `src/overview/overview-screen.test.tsx`

**Interfaces:**

- Consumes: `getMyAgentOptions`, `getContractsOptions`, `useServerStatus`, `recordCredits`, `useCountdown` and `ChartFrame`.
- Produces `OverviewScreen()`, which shows:
  - the agent symbol, HQ (as a link to the waypoint), credits and ship count
  - a credits line chart from `spacetraders:credits`, or the text "Credits history starts now" when there are fewer than 2 samples
  - active contracts (accepted and not fulfilled), as links
  - a "Next reset in <label>" countdown

- [ ] **Step 1: Write failing tests** with `fixtureFetch(status, my-agent, contracts)`:
  - `"shows credits and HQ link"`
  - `"records a credit sample on each agent fetch"`
  - `"shows the reset countdown"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Command: `bun --filter @projects/spacetraders test -- src/overview`
- [ ] **Step 3: Commit.** Message: `feat(spacetraders): overview with credits chart and reset countdown`

### Task 11: Fleet table and ship details (read and actions)

**Files:**

- Create:
  - `src/fleet/fleet-screen.tsx`
  - `src/fleet/ship-screen.tsx`
  - `src/fleet/ship-actions.tsx`
  - `src/fleet/use-ship-mutation.ts`
  - `src/fleet/navigate-dialog.tsx`
- Test: `src/fleet/fleet-screen.test.tsx`, `src/fleet/ship-screen.test.tsx`, `src/fleet/use-ship-mutation.test.tsx`

**Interfaces:**

- Consumes:
  - `getMyShipsOptions` (fetch every page and concatenate them)
  - `getMyShipOptions`
  - mutations: `orbitShip`, `dockShip`, `navigateShip`, `patchShipNav` (flight mode), `refuelShip`, `extractResources`, `sellCargo` and `jettison`
  - `getSystemWaypointsOptions`, for the navigate picker
  - `useCountdown` and `DataTable`
- Produces:
  - `FleetScreen()`:
    - columns: symbol, role, status, waypoint, fuel and cargo (as `current/capacity`)
    - filters: role, status and system
  - `ShipScreen({ shipSymbol })`:
    - nav panel with the status and an arrival countdown, plus cargo and fuel shown as core-ui `Meter`s
    - a cargo table, where each row offers sell or jettison
    - an actions bar whose buttons are enabled by state: Orbit when docked; Dock when in orbit; Navigate and Extract (with a cooldown countdown) when in orbit; Refuel and Sell when docked
  - `useShipMutation(shipSymbol, mutation)`:
    - On success, it writes the returned `nav`, `fuel`, `cargo` and `cooldown` into the `getMyShipOptions` cache with `setQueryData`, and updates the agent's credits.
    - On error, it leaves the cache unchanged and returns `apiErrorMessage(error)` for display inline.

- [ ] **Step 1: Write failing tests:**
  - `"fleet filters by status"`
  - `"ship row links to /spacetraders/fleet/<symbol>"`
  - `"orbit updates nav status without refetch"` (uses `ship` and `orbit`, and checks that `fixtureFetch` was called once for the mutation and never again for `GET` ship)
  - `"navigate shows arrival countdown and refetches once on arrival"` (uses `navigate`)
  - `"sell while in orbit shows 'Ship is not docked'-style message and ship unchanged"` (uses `error-not-docked`). This pins Review Focus 4.
  - `"extract disables the button until cooldown ends"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Command: `bun --filter @projects/spacetraders test -- src/fleet`
- [ ] **Step 3: Commit.** Split the work in two if a diff grows past the house-style limit. Messages: `feat(spacetraders): fleet table and ship details` and `feat(spacetraders): ship actions`

### Task 12: Contracts

**Files:**

- Create: `src/contracts/contracts-screen.tsx`, `src/contracts/contract-screen.tsx`
- Test: `src/contracts/contracts.test.tsx`

**Interfaces:**

- Consumes: `getContractsOptions`, `getContractOptions`, `acceptContractMutation`, `deliverContractMutation` and `fulfillContractMutation`.
- Produces:
  - `ContractsScreen()`:
    - columns: faction, type, deadline, payment (on accept / on fulfil) and status
    - filters: status (open, accepted, fulfilled)
  - `ContractScreen({ contractId })`:
    - delivery terms with a `Meter` per good showing `unitsFulfilled/unitsRequired`
    - Accept when the contract isn't accepted
    - Deliver: pick a ship docked at the destination that carries the good
    - Fulfil once every good is delivered

- [ ] **Step 1: Write failing tests:**
  - `"lists the starting contract"`
  - `"accept updates status and credits"` (uses `accept-contract`)
  - `"deliver lists only ships docked at the destination holding the good"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Then commit. Command: `bun --filter @projects/spacetraders test -- src/contracts`. Message: `feat(spacetraders): contracts table and details`

### Task 13: System map, waypoints, market and shipyard

**Files:**

- Create:
  - `src/system/system-screen.tsx`
  - `src/system/system-map.tsx`
  - `src/system/waypoint-screen.tsx`
  - `src/system/market-panel.tsx`
  - `src/system/spread-chart.tsx`
  - `src/system/shipyard-panel.tsx`
  - `src/system/use-all-pages.ts`
- Test: `src/system/system.test.tsx`, `src/system/use-all-pages.test.ts`

**Interfaces:**

- Consumes:
  - `getSystemWaypointsOptions` (`type` and `traits` passed as server-side query parameters)
  - `getWaypointOptions`, `getMarketOptions` and `getShipyardOptions`
  - mutations: `purchaseCargo`, `sellCargo` and `purchaseShip`
  - the ships cache
- Produces:
  - `useAllPages<T>(fetchPage: (page: number) => Promise<{ data: T[]; meta: { total: number; page: number; limit: number } }>, key)`. It fetches page 1, then pages 2 through `ceil(total/20)` one after another, and returns the concatenated rows.
  - `SystemScreen({ systemSymbol })`:
    - a map: a TanStack Charts scatter of waypoint x/y coloured by type, with your ships in this system as a distinct mark; clicking a mark navigates to the waypoint
    - a waypoints table with columns symbol, type, traits and "ships here"
    - filters: type and trait (on the server when the API supports them)
  - `WaypointScreen({ systemSymbol, waypointSymbol })`:
    - traits
    - a market panel, when the waypoint has the `MARKETPLACE` trait:
      - a goods table with symbol, supply, purchase price, sell price and volume
      - Buy and Sell using a ship docked here
      - a spread chart: bars of `sellPrice - purchasePrice` per good
    - a shipyard panel, when it has `SHIPYARD`: ship types and prices, plus Buy

- [ ] **Step 1: Write failing tests:**
  - `"useAllPages fetches every page in order"` (3 pages, 45 rows)
  - `"a 45-row system queues without a 429 reaching the UI"`: `fixtureFetch` returns a 429 once with `Retry-After: 1`, and the table still renders 45 rows. This pins Review Focus 5.
  - `"type filter passes type to the API"`
  - `"market sell uses a docked ship and updates credits"` (uses `market` and `sell`)
  - `"shipyard panel only for SHIPYARD waypoints"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Command: `bun --filter @projects/spacetraders test -- src/system`
- [ ] **Step 3: Commit.** Messages: `feat(spacetraders): system map and waypoints` and `feat(spacetraders): market and shipyard`

### Task 14: Agents leaderboard

**Files:**

- Create: `src/agents/agents-screen.tsx`, `src/agents/agent-screen.tsx`, `src/agents/leaderboard-chart.tsx`
- Test: `src/agents/agents.test.tsx`

**Interfaces:**

- Produces:
  - `AgentsScreen()`:
    - a bar chart of `useServerStatus().leaderboards.mostCredits`
    - a server-paged `DataTable` of `GET /agents?page=n&limit=20` with columns symbol, faction, HQ, credits and ships, and Previous/Next controls
    - no filtering across pages
  - `AgentScreen({ agentSymbol })`

- [ ] **Step 1: Write failing tests:**
  - `"shows page 1 and requests page 2 on Next"`
  - `"leaderboard chart reads the status leaderboards (no /agents paging)"`
- [ ] **Step 2: Run the tests and see them fail.** Then implement, then run them again and see them pass. Then commit. Command: `bun --filter @projects/spacetraders test -- src/agents`. Message: `feat(spacetraders): agents leaderboard`

### Task 15: Wire into game-shell, both apps and the launcher

**Files:**

- Modify:
  - `src/spacetraders-app.tsx`: export `SpaceTradersProvider`, `SessionGate` and every screen
  - `packages/spacetraders/package.json`: exports `./spacetraders-app` and `./styles.css`, and lists the other top-level files in `unexported`
- Create:
  - `packages/game-shell/src/spacetraders-page.tsx`
  - an export for it in `packages/game-shell/package.json`
  - `SpaceTradersArt` in `launcher/project-art.tsx`
- Modify: `packages/game-shell/src/projects-grid.tsx`, adding a card after Workouts:
  - title "SpaceTraders"
  - tags `["Game", "Live API", "Your own agent"]`
  - copy: "Fly ships, trade and mine in SpaceTraders' live universe with your own agent."
- Create, in each of `apps/static/src/routes/` and `apps/web/src/routes/`:
  - `spacetraders.tsx` (layout)
  - `spacetraders.index.tsx`
  - `spacetraders.fleet.index.tsx`
  - `spacetraders.fleet.$shipSymbol.tsx`
  - `spacetraders.contracts.index.tsx`
  - `spacetraders.contracts.$contractId.tsx`
  - `spacetraders.systems.$systemSymbol.index.tsx`
  - `spacetraders.systems.$systemSymbol.$waypointSymbol.tsx`
  - `spacetraders.agents.index.tsx`
  - `spacetraders.agents.$agentSymbol.tsx`
- Modify:
  - `LINKS` in both `__root.tsx` files: add `{ to: "/spacetraders", label: "SpaceTraders" }` after Workouts
  - `apps/web/src/utils/orpc.ts`: the QueryCache `onError` skips the toast when `query.meta?.silent` is set
  - both apps' CSS: import `@projects/spacetraders/styles.css` the way the other games' styles are imported
- Test: `packages/game-shell/src/spacetraders-page.test.tsx`

**Interfaces:**

- Consumes: everything from Task 8 through Task 14.
- Produces:
  - `SpaceTradersLayout({ children })`:
    - `GameHeader` with the title "SpaceTraders"
    - `useIsClient` gating with a `Skeleton`, as in `IdlePage`
    - `SpaceTradersProvider`, whose `renderLink` is router `<Link to={href}>`
    - `SessionGate`
    - sub-navigation: Overview, Fleet, Contracts, System (HQ system), Agents
  - Page components `SpaceTraders{Overview,Fleet,Ship,Contracts,Contract,System,Waypoint,Agents,Agent}Page`, one per route, each taking its route params as props
  - The route files only read params and render the page.

- [ ] **Step 1: Write failing tests:**
  - `"layout renders ConnectScreen with no session"`
  - `"renderLink produces router links with basepath"`
- [ ] **Step 2: Implement it, then run the gate.** Command: `bun run build && bun check-types && bun lint && bun knip && bun check:exports && bun check:ark && bun run test`. Expected: all pass.
- [ ] **Step 3: Check it by hand.** Run `bun dev`, open `/projects/spacetraders` in the static app, paste a real agent token, then orbit and dock the command ship.
- [ ] **Step 4: Commit.** Message: `feat(game-shell,web,static): SpaceTraders in the launcher and header`

### Task 16: E2E with replayed fixtures

**Files:**

- Create: `apps/e2e/tests/spacetraders/replay.ts`, `apps/e2e/tests/spacetraders/play.spec.ts`
- Modify: `apps/e2e/CLAUDE.md`, to document the first network-mocked suite

**Interfaces:**

- Produces: `replayFixtures(page: Page, names: string[]): Promise<void>`.
  - It reads `packages/spacetraders/fixtures/<name>.json` and serves them with `page.route("https://api.spacetraders.io/v2/**", ...)`, matching method and path.
  - Any request it can't match fails the test.
  - It also seeds `spacetraders:agents` with the recorded agent, through `page.addInitScript` and the TanStack DB row format (see `tests/idle-rpg/seed-save.ts`).

- [ ] **Step 1: Write the specs:**
  - `"connect with an agent token lands on the overview"`
  - `"open a ship, orbit, navigate, see the arrival countdown"`. Use `page.clock` to jump to arrival, then check that it shows "In orbit at <dest>".
  - `"sell at the market updates credits"`
  - `"a 401 shows the wiped notice and no toast"`. This pins Review Focus 2.
  - Run the a11y check from `tests/a11y.ts` on the overview and ship pages.
- [ ] **Step 2: Run the suite.** Command: `bun e2e -- --project=chromium tests/spacetraders`, then `--project=phone`. Expected: PASS.
- [ ] **Step 3: Run the full gate.** Command: `bun check`. Expected: PASS.
- [ ] **Step 4: Commit.** Message: `test(e2e): SpaceTraders flows against replayed fixtures`
