# packages/game-shell

The game pages and app chrome `apps/web` and `apps/static` share, so neither keeps its own copy of the game routes. Each app keeps thin `createFileRoute` files that hand a page its search, params and **Room backend** (and, in `apps/web`, the sign-in gate).

## Layout

The file tree, with a line on each file, is in [LAYOUT.md](LAYOUT.md).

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
