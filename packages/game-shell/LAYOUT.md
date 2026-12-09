# packages/game-shell layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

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
