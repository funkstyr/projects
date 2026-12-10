# apps/e2e

Playwright end-to-end suite, five projects (plus the `@pr-media` capture config, [below](#pr-media)). The ports below are the main checkout's; a git worktree gets its own (see [Ports](#ports)).

- **`chromium`** — `tests/` except `tests/rooms` and `tests/phone`, against the **`apps/static` preview server** (port 4173, base path `/projects/`).
- **`phone`** — `tests/phone/` except `tests/phone/table`, the same static preview in Chromium as a 375px-wide touch phone (`isMobile`, `hasTouch`: a coarse pointer, so core-ui's 44px targets apply).
- **`phone-table`** — `tests/phone/table/`, the Royalty Table mid-Game on the same phone: dock, Tribute, motion, results, log sheet. Split from `phone` only so CI runs it as a job of its own (`pages-table`), those specs being most of the static site's e2e time. It starts the rooms stack but not the signed-in app.
- **`rooms`** — `tests/rooms/`, guest Rooms against a local rooms-worker (`wrangler dev` on 8788) and a second static build pointed at it (port 4174).
- **`web`** — `web-tests/`, the signed-in app: `apps/server` (port 3100) + `apps/web` in `vite dev` (port 3101) against a throwaway SQLite file. Set up in `web-stack.ts`.

## Layout

The file tree, with a line on each file, is in [LAYOUT.md](LAYOUT.md).

Every project runs with `reducedMotion: "reduce"` (the shared `use` in `playwright.config.ts`), so nothing waits on an animation. A spec about motion opts out with `test.use({ reducedMotion: "no-preference" })` (as `tests/motion/` does). `bun pr-media` captures with motion on.

Specs find controls by role and name ("Create set", "Active Seconds", `radio` "Easy", the `listbox` "Your hand"): when a control is renamed for the ui-sdk agent bridge, update the spec in the same change.

A new top-level page goes in the `a11y-themes.spec.ts` list of its project (static or web), which scans it with `colorScheme` light and dark. Each spec calls `expectNoSeriousA11yViolations(page, "<screen>")` at its key screens (after content renders; dialogs while open). It fails on serious/critical axe violations. It scans the page at rest: it settles running animations first, and if anything starts animating during the scan (a Royalty bot's turn ending, say) it settles and scans again, up to three times, since a half-faded element reads as low contrast. Fix the UI; if a fix is out of scope, pass `exclude: [{ rule, selector, reason }]` for that one node with a follow-up issue in the reason, never a whole rule.

Game pages keep Rules, Restart, End session, Close Room, Leave seat (and Royalty's solo Play with friends online, with a Room backend) behind the header's Game actions (⋯): reach them with `tests/game-actions.ts` (`chooseGameAction(page, "Close Room")`), which handles both the phone's sheet of buttons and the wider menu of menu items.

A UI fix that only shows at phone width gets a `tests/phone` spec: `testInEachTheme` runs it light and dark, `expectNoHorizontalOverflow` (content in a sideways-scrolling box doesn't count; `expectNoOverflowInMain` on `vite dev` pages, whose router devtools sit off-screen) and `expectTapTargets(scope)` (every visible control at least 44px; a control inside a `<label>`, like a switch, is measured by its label) guard the layout; `expectOnScreen(targets)` and `expectInBottom(target, px)` check what must show without scrolling; `expectNoVerticalScroll(page)` that a one-screen page (the phone's Royalty Table) doesn't scroll at all. `expectFanStrips(listbox)` checks each card of an overlapping fan shows at least 24×44 (within its own row, when the fan takes two).

## Network-mocked specs

SpaceTraders talks to the live `api.spacetraders.io`, so its specs (`tests/spacetraders/`, `tests/phone/spacetraders.spec.ts`) are the suite's only network-mocked ones: they import `test` from `tests/spacetraders/replay.ts`, not `@playwright/test`. That `test` blocks service workers (a worker's requests bypass `page.route`) and aborts every request to a host other than localhost; each one, and each API request no fixture answers, fails the test when it ends, listed. Before that check it lets the page settle (`settle.ts`): it turns the page's event loop until no request is open and none starts for a few turns, so a fetch the last step started (a navigation's) is caught every run, and a spec needn't wait for the page it ends on. A request still open after 10s fails the test too. Nothing reaches the live API.

- `replayFixtures(page, names, { seed, extra, otherAgents })` answers `https://api.spacetraders.io/v2/**` from `packages/spacetraders/fixtures/<name>.json` (`bun --filter @projects/spacetraders record-fixtures`), matching method and path as `fixtureFetch` does (query included, the last match wins); a fixture recorded without a query also answers its path's first page (`?page=1`, any `limit`, no other parameter), so page 2 or a filter must be recorded and a wrong `page=` can't pass (`tests/spacetraders/fixture-match.ts`). `extra` adds hand-built entries after them. Unless `seed: false` (the Connect screen), it stores the recorded agent as the active one before the first load (`spacetraders:agents` and `spacetraders:active`, TanStack DB rows), with a `resetDate` matching `status.json`'s; `otherAgents` (symbols) saves more agents beside it, not active (token `<symbol>-token`).
- `serveEntries(page, entries)` layers more responses mid-test: they win over earlier ones, so a spec changes what the server says from a point on (the ship in orbit at its destination once a flight lands).
- Fixtures are read from disk, so a change to a fixture changes the specs: rerun them after `record-fixtures`.
- Run them from `apps/e2e`: `bunx playwright test --project=chromium tests/spacetraders` and `bunx playwright test --project=phone tests/phone/spacetraders.spec.ts`.
- SpaceTraders is not in `a11y-themes.spec.ts`: that spec imports `@playwright/test`, so its SpaceTraders pages would call the live API (or show only the Connect screen). `play.spec.ts` runs the axe scans (`expectNoSeriousA11yViolations`) at its screens against the replayed fixtures, and the phone spec checks the overview and a ship fit 375px in light and dark.

## PR media

`bun pr-media` (root; `--help`) puts phone screenshots and GIFs of UI flows in a PR (scripts/pr-media.ts):

1. Runs every spec tagged `@pr-media` with `playwright.pr-media.config.ts`: a 390×844 touch phone, once per project `pr-media-light` / `pr-media-dark`. The rooms servers start, so solo and online flows both work, and the web stack (`vite dev`) for dev-only pages like Royalty Watch; the static preview stays down. `--grep <pattern>` narrows it: post only the flows a change touches.
2. Each spec calls `recordFlow(browser, testInfo, "<flow>")` (`tests/pr-media/media.ts`): a recorded page, `other()` for extra guests (not recorded), `snap("<step>")` for each screenshot and `finish()` to save the recording. Files land in `pr-media-out/<scheme>/<flow>/NN-<step>.png` and `<scheme>/<flow>.webm` (gitignored).
3. Turns each recording into a GIF with `ffmpeg` (8 fps, 320px). Without ffmpeg on PATH it says how to install it and carries on: the set has screenshots and links the WebM recordings. Playwright's bundled ffmpeg can't write GIFs.
4. Commits the set to the orphan `pr-media` branch under `pr-<N>/<label>/` (from a temporary worktree; nothing else is touched) and posts or replaces one comment per label on PR #N, with images inline from `raw.githubusercontent.com` pinned to that commit. `--pr <N>` defaults to the current branch's PR; `--label` defaults to `after` (use `before` from the base branch); `--no-publish` only captures. A set over 25 MB is refused.

`bun pr-media:delete --pr <N>` removes a PR's folder; `--closed` removes every closed PR's or issue's. History keeps the files, so old comments still render.

`bun e2e` skips `@pr-media` specs (`grepInvert` in `playwright.config.ts`, and `chromium` ignores `tests/pr-media`). A new flow: a spec in `tests/pr-media/` with `{ tag: "@pr-media" }`, driving the UI as the other specs do (roles and names), one `snap` per state a reviewer should see.

## Ports

Every port the suite binds comes from `ports.ts`, so `bun e2e` can run in several git worktrees at once:

| Checkout                              | static | rooms site | rooms-worker | server | web    | wrangler inspector   |
| ------------------------------------- | ------ | ---------- | ------------ | ------ | ------ | -------------------- |
| Main (`.git` is a directory, or none) | 4173   | 4174       | 8788         | 3100   | 3101   | first free from 9229 |
| Worktree (`.git` is a file)           | base   | base+1     | base+2       | base+3 | base+4 | base+5               |
| `E2E_PORT_BASE=<n>` (any checkout)    | n      | n+1        | n+2          | n+3    | n+4    | n+5                  |

A worktree's base is an FNV-1a hash of its absolute path: one of 1000 ten-port slots from 20000 to 29990, below the OS ephemeral range. It is the same on every run. To see it, run `bun -e 'import { e2ePorts } from "./ports"; console.log(e2ePorts)'` from `apps/e2e`. If two worktrees hash to the same slot, or something else holds a port, set `E2E_PORT_BASE` (an integer from 1024 to 65530) in one of them: `E2E_PORT_BASE=31000 bun e2e`. Turbo passes it through.

No webServer is reused (`reuseExistingServer: false`, and every server binds a strict port). A busy port fails the run at startup instead of silently testing another checkout's servers. Stop a leftover `vite preview` or `wrangler dev` from an earlier run before starting a new one.

## Commands

| Command                        | Purpose                       |
| ------------------------------ | ----------------------------- |
| `bun e2e`                      | Run the suite (root shortcut) |
| `bun --filter e2e test:e2e`    | Same, scoped via Turbo        |
| `bun --filter e2e test:e2e:ui` | Open the Playwright UI runner |

## Gotchas

- `playwright.config.ts` starts the static app via `bun --cwd=../static run serve`; CI requires a built `static` bundle, and `web` needs the server's and web app's workspace packages built (`turbo` makes `static#build`, `server#build`, `web#build`, and the room-server/room-protocol builds the worker bundles, `test:e2e` dependencies).
- baseURL is the static port's `/projects/` (`chromium`, `phone`, `phone-table`), the rooms site's `/projects/` (`rooms`) or `WEB_URL` (`web`) — relative paths in specs are resolved against it. Never hard-code a port in a spec: import `WEB_URL` from `web-stack.ts` or use `e2ePorts`.
- `web` deletes and re-migrates `apps/e2e/tmp/web-e2e.db` (gitignored) on every run via `@projects/db`'s `db:migrate`, with a fresh random `BETTER_AUTH_SECRET`. Every var in `@projects/env/server` is set in `web-stack.ts` (dotenv never overrides a set var), so a developer's `apps/server/.env` can't redirect it. Its servers are never reused: stop anything on its ports first.
- The run fails in global teardown if `apps/web`'s dev server logged `module is not defined` (or `require`/`exports`/…): a CommonJS dependency inlined by `ssr.noExternal: true` (#196). The page still answers 200, so only the log shows it. Add the named package to `DEV_SSR_COMMON_JS` in `apps/web/vite.config.ts` (dev-only `ssr.external`; the build bundles it).
- `web` specs make a new user per test (`newUser`) and use extra `browser.newContext()`s for second devices or second users.
- After a full page load in `web`, go through `open(page, path)`: SSR paints controls before React hydrates them, and an early fill or click is lost.
- Every project's servers start for any run (Playwright's `webServer` is global); `--project chromium` still boots the `rooms` and `web` servers. `E2E_PROJECTS=rooms` (comma-separated) runs only those projects and skips a stack none of them use: CI runs four such groups in parallel (`ci.yml`, `e2e-shard`), and `ci-groups.test.ts` fails when a project is in no group or in two.
- `rooms` runs against a second static build (`apps/static/dist-rooms`, gitignored) on the rooms site port (:4174 in the main checkout), built with `VITE_ROOM_HOST` set to `wrangler dev` on the rooms-worker port (:8788), which has `ALLOWED_ORIGINS` set to that site. Both servers are local: nothing reaches the deployed worker or its Lobby. Run one project with `bunx playwright test --project=rooms`.
- **Guest Room chat is on in the rooms stack** (`--var GUEST_ROOM_CHAT:on` for `wrangler dev`, `VITE_GUEST_ROOM_CHAT=on` for the rooms site's build), though production's is off, so the guest-chat specs (`rooms/royalty-chat`, `phone/guest-royalty-chat`, the chat sheet's @pr-media flow) run. Chat off is covered by the rooms-worker's runtime test and game-shell's backend test.
- The second static preview passes `--bypass-lock`: Vite 8 allows one `vite preview` per project otherwise.
- Each `rooms` spec uses a fresh slug (`newRoomSlug()`) and one browser context per guest (each its own guest secret). `playTributeUntilDealt` asks (the grid, or rank then suit at 375px) and returns from the fan until the next deal. `playUntilGameEnds` plays seated guests' turns (pass when allowed, else lead the first card) until "Next Game starting…" (the countdown in the results sheet).
- Tests run **fully in parallel** locally; CI runs four project groups (pages, pages-table, rooms, web) as parallel jobs with 3 workers each (`E2E_WORKERS`) and 2 retries, and skips them for a PR that only touches docs, Markdown, `.claude/` or `scripts/`, in the `mcr.microsoft.com/playwright` image (keep its tag on the catalog's `@playwright/test` version).
- **The flake gate** (`bun flake-gate`, root; CI's `flake-gate` job on a PR that changes a spec or unit test) runs the changed specs with `--repeat-each=5 --retries=0` and `--tsconfig=cpu-throttle/tsconfig.json`, which maps `@playwright/test` to `cpu-throttle/playwright-test.ts`: the same API, every page CPU-throttled 6× through CDP (`E2E_CPU_THROTTLE`). Specs keep importing `@playwright/test`; a new value imported from it must be re-exported there (`cpu-throttle.test.ts` fails otherwise). Reproduce one by hand from `apps/e2e`: `CI=1 bunx playwright test --repeat-each=5 --retries=0 --tsconfig=cpu-throttle/tsconfig.json <spec>`.
- Time-driven flows (workout-timer phases) use `page.clock.install()` before `goto` and `page.clock.runFor(ms)` to advance — never wait on real wall-clock time. An installed clock flows in real time, so a game keeps playing while a spec waits: stop it with `pauseClock` (`tests/idle-rpg/pause-clock.ts`) before reading an exact count. Never pause before `expectNoSeriousA11yViolations`: the scan waits on the page's timers, which a paused clock never fires.
- Reports land in `playwright-report/` and traces in `test-results/` — both gitignored and in `permissions.deny`. With `CI` set, Playwright also writes `playwright-results.json` (gitignored), which `scripts/e2e-report.ts` turns into the failed and flaky tests of the PR quality report. On a push to `main` it also writes each group's flaky ledger (`flaky-ledger-<group>` artifact, kept 14 days: the specs that passed only on a retry, `scripts/flaky-ledger.ts`). The daily **Flaky triage** workflow (`.github/workflows/flaky-triage.yml`, `scripts/flaky-triage-run.ts`) reads a week of ledgers and opens a `needs-triage` + `flaky-e2e` issue for each spec that flaked in more than one run, or updates its existing one: it reopens one closed as completed only when the spec flaked after the close, and leaves one closed for any other reason (not planned, a duplicate). Preview its plan with `bun scripts/flaky-triage-run.ts --dry-run`.
