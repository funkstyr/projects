# packages/game-shell

The game pages and app chrome `apps/web` and `apps/static` share, so neither keeps its own copy of the game routes. Each app keeps thin `createFileRoute` files that hand a page its search, params and **Room backend** (and, in `apps/web`, the sign-in gate).

## Layout

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── _ids-test-utils.ts   # slugOf: branded slugs for tests, so none casts
├── client-error-reporter.ts  # installErrorReporter / useClientErrorReporter: uncaught errors, unhandled rejections, error-screen catches and undecodable Room frames, beaconed to `clientErrorEndpoint(server)` (POST /client-errors), deduped, 10 a page; reportClientError
├── error-screen.tsx          # ErrorScreen: the routers' defaultErrorComponent (web, static): "Something went wrong", Reload, reported as `boundary`; CrashProbe: throws on `?crash-test` (home pages, for e2e)
├── room-backend.ts           # RoomBackend seam: guestRoomBackend (rooms-worker + Lobby), serverRoomBackend (Bun server, no Lobby)
├── room-search.ts            # validateRoomSearch: `?visibility=public` on Room pages (the search validators are plain checks, no arktype: they're in the entry chunk)
├── tic-tac-toe-search.ts     # validateTicTacToeSearch: `?difficulty`
├── timer-search.ts           # validateTimerSearch: `?view&kind&id`
├── use-document-title.ts     # useDocumentTitle: titles the tab, restores on leave
├── open-room-page.tsx        # OpenRoomPage: open a Room; with a Lobby, Quick match first, then Open a private/public Room, Room options (Visibility), Open games
├── tic-tac-toe-room-page.tsx # TicTacToeRoomPage: a live tic-tac-toe Room
├── royalty-room-page.tsx     # RoyaltyRoomPage: a live Royalty table
├── use-next-room.ts          # useNextRoom: Play again (open a Room on the backend, send it, follow `room.next`), Join the next game (unexported)
├── tic-tac-toe-page.tsx      # TicTacToePage: vs the bot, link to online play when there's a backend
├── royalty-page.tsx          # RoyaltyPage: vs three bots, link to online play when there's a backend
├── timer-page.tsx            # TimerPage: workout timer, screen kept in the URL
├── idle-page.tsx             # IdlePage: idle RPG (client-only)
├── spacetraders-page.tsx     # SpaceTradersLayout (client-only: provider with the router's Link, navigate and query params (setSearch merges a patch into the raw current search, keeping params the tables do not read; replace for typing), SessionGate, sub-nav; on /spacetraders/account the page is SessionGate's `ungated` content, so Account shows with no agent active or a wiped one) and one SpaceTraders*Page per route; RouterLink (the renderLink)
├── spacetraders/             # sub-nav.tsx: Overview, Fleet, Contracts, Trade, System (the agent's HQ system, once known), Galaxy, Agents, Account; search-params.ts: stSearchParams (the router's parsed search, string and number values only)
├── app-shell.tsx             # AppShell({ nav }): skip link, theme, site header over main, toaster and ui-sdk agent (both loaded once idle); hands game headers the site nav
├── nav-current.ts            # isCurrent / isHome / selectPathname: which section or page a path is in (unexported)
├── nav-header.tsx            # NavHeader({ home, links, pages, trailing }): primary nav (current page underlined), theme toggle; below `sm` the current section's or `pages` entry's name in home's place (unexported)
├── nav-menu.tsx              # NavMenu: home and the sections as a menu below `sm`, a stand-in button until nav-menu-popup loads (unexported)
├── nav-menu-popup.tsx        # NavMenuPopup: the sections menu itself, loaded on idle or first use (unexported)
├── projects-grid.tsx         # ProjectsGrid: the home-page launcher, one card per game or tool
├── launcher/                 # project-card.tsx, project-art.tsx (ProjectsGrid's cards and SVG art)
├── rooms-unavailable.tsx     # "Online play isn't available here", or "There's no Room at this link" for a slug that can't be one (unexported)
├── game-routes.ts            # Room page paths both apps mount (unexported)
├── lobby/                    # open-games.tsx, room-options.tsx (Visibility disclosure), visibility-selector.tsx, open-room-label.ts
├── testing/                  # renderInRouter: a page in an in-memory router (tests only)
└── styles.css                # Tailwind @source for the package; hides the site header below 640px on a game page (exported as ./styles.css)
```

## Subpath exports

`./app-shell`, `./room-backend`, `./room-search`, `./open-room-page`, `./tic-tac-toe-room-page`, `./royalty-room-page`, `./tic-tac-toe-page`, `./tic-tac-toe-search`, `./royalty-page`, `./timer-page`, `./timer-search`, `./idle-page`, `./spacetraders-page`, `./projects-grid`, `./use-document-title`, `./styles.css`.

## Commands

| Command                                         | Purpose                            |
| ----------------------------------------------- | ---------------------------------- |
| `bun --filter @projects/game-shell dev`         | tsdown --watch                     |
| `bun --filter @projects/game-shell build`       | tsdown                             |
| `bun --filter @projects/game-shell test`        | vitest run                         |
| `bun --filter @projects/game-shell check-types` | tsc --build && tsc --noEmit -p src |

## Conventions

- **One header bar on a phone's game pages.** `AppShell` takes the site's `nav` (home, sections, the app's `trailing` controls) and renders `NavHeader`; it also provides core-ui's `SiteNavProvider` (the sections menu with home, and the theme toggle) to the page. Every game page renders core-ui's `GameHeader` (Royalty and tic-tac-toe inside their packages; Idle RPG, the timer and SpaceTraders from `IdlePage` / `TimerPage` / `SpaceTradersLayout`), and below 640px `styles.css` hides the `[data-site-header]` while a `[data-game-header]` is on the page. The app's `trailing` controls (web's user menu) aren't in that bar.
- **Never reads env or app code.** Apps build their `RoomBackend` (from `VITE_ROOM_HOST`, or the web app's oRPC client) and pass it in; `undefined` means the build has no online play.
- **`chat` marks a backend whose game Rooms carry chat, and who sends it**: `"members"` on the Bun server, `"seated"` for guest Rooms (only a guest holding a Seat). `RoyaltyRoomPage` then shows the Room's chat (`@projects/room-client/chat-panel`) beside the Table, under the play log, on the same socket. For `"seated"` the Table says who the guest is (a guest Room sends no Room snapshot), and a guest without a Seat gets the input disabled with "Take a Seat to chat". Tic-tac-toe pages show no chat.
- **`lobby` undefined hides Lobby UI.** Visibility, Quick match and Open games only render when the backend has a Lobby (guest Rooms). The Bun server has none yet.
- `socketOptionsFor(kind, visibility)` returns the same function for the same arguments, so Room sockets only reopen on a new slug. Apps create their backend once, at module level.
- Pages navigate by the paths in `game-routes.ts`, which both apps mount. The package has no registered router, so `Link`/`navigate` targets aren't type-checked here: change a path in both apps and here together.
- **Watch mode (`/royalty/watch`) is not here.** It's dev-only: each app's route lazy-imports `@projects/royalty/royalty-watch` under `import.meta.env.DEV`, so production bundles drop it and the sim.
- Page tests render through `testing/render-in-router.tsx` and assert on `router.state.location`; Room sockets are played with `@projects/config/fake-websocket`, the Lobby with a stubbed `fetch`.
- `react`, `react-dom`, `tailwindcss`, `lucide-react`, `@tanstack/react-query`, `@tanstack/react-router` are peerDependencies.
