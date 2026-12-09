# packages/tic-tac-toe layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── _ids-test-utils.ts   # uid / iid / slugOf: branded ids for tests, so none casts
├── engine.ts, engine.test.ts        # Pure game engine
├── engine.properties.test.ts       # Hard (random source pinned) against every opponent move: never loses, always takes a win on the spot
├── use-game.ts, use-game.test.ts    # React hook bridging engine ↔ UI
├── storage.ts, storage.test.ts      # Persistence: TanStack DB collections (scores per Difficulty, last side) via @projects/local-store
├── legacy-storage.ts                # Reads the pre-collections keys (tic-tac-toe:stats, tic-tac-toe:side) for the one-time migration
├── game.tsx                         # Solo game vs the bot
├── board-cell.tsx                   # One board cell (shared by solo and Room)
├── cell-keys.ts                     # Stable React keys for the nine cells
├── tic-tac-toe-room.tsx             # Multiplayer board, rendered from a Room snapshot (subpath-exported)
├── room-turn.ts                     # Pure prompt / can-move / can-rematch rules for the Room view
├── use-tictactoe-socket.ts          # Room socket hook (on `@projects/room-client`): board + move/rematch; the app passes its host
├── room.ts                          # tictactoeRoomKind: the tic-tac-toe Room kind's RoomKindModule (server-safe, exported as ./room)
├── room-kind/reducer.ts             # Room reducer: wraps the engine; X = creator, first other mover claims O; rematch swaps sides
├── tic-tac-toe-app.tsx              # App shell (subpath-exported)
├── tic-tac-toe-agent.test.tsx       # ui-sdk agent picks options and plays (jsdom)
├── side-selector.tsx                # core-ui ChoiceControl (ui-sdk SegmentedControl)
├── difficulty-selector.tsx          # core-ui ChoiceControl (ui-sdk SegmentedControl)
└── styles.css                       # Tailwind @source for the package (exported as ./styles.css)
```
