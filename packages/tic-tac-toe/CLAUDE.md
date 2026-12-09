# packages/tic-tac-toe

Tic-tac-toe: pure engine + React UI + bot + persistence. Consumed by `apps/web` and `apps/static` via subpath exports.

## Layout

The file tree, with a line on each file, is in [LAYOUT.md](LAYOUT.md).

## Subpath exports

`./engine`, `./use-game`, `./tic-tac-toe-app`, `./tic-tac-toe-room`, `./room-turn`, `./use-tictactoe-socket`, `./room`, `./styles.css`. `./room` runs on the server (registered by `apps/server` and `apps/rooms-worker`): nothing reachable from it may import React or the DOM.

## Commands

| Command                                          | Purpose                            |
| ------------------------------------------------ | ---------------------------------- |
| `bun --filter @projects/tic-tac-toe dev`         | tsdown --watch                     |
| `bun --filter @projects/tic-tac-toe build`       | tsdown                             |
| `bun --filter @projects/tic-tac-toe test`        | vitest run                         |
| `bun --filter @projects/tic-tac-toe check-types` | tsc --build && tsc --noEmit -p src |

## Conventions

- **Engine is pure** — same rule as `@projects/royalty`. Tests must run without jsdom.
- **Saves follow ADR 0008** via `@projects/local-store`: `tic-tac-toe:scores` (one row per Difficulty) and `tic-tac-toe:settings` (the `side` row), arktype-checked on load. On first load `createTicTacToeStore` moves the old `tic-tac-toe:stats` / `tic-tac-toe:side` keys in and removes them. `storage.ts` keeps its function API (`readStats`, `writeStats`, `readLastUsedSide`, `persistSide`); never write those keys by hand.
- `react`, `react-dom`, `tailwindcss` are peerDependencies.
- Controls are ui-sdk via `core-ui` (`segmented-control`, `button`). Cell names carry their mark ("Cell 5, X"), so an agent reads the board from the cells; keep that shape (e2e matches it too).
- The package never reads env: each app binds the Room host from its own env (`apps/web/src/components/rooms/room-endpoint.ts`, `apps/static/src/components/room-backend.ts`) and passes it to `useTicTacToeSocket`.
- App shell (`tic-tac-toe-app.tsx`) is what apps mount; route files in `apps/{web,static}` should be thin wrappers around it.
