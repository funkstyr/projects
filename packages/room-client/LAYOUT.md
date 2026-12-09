# packages/room-client layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── _ids-test-utils.ts   # uid / slugOf / pos: branded ids for tests, so none casts
├── room-endpoint.ts       # roomSocketOptions (Bun server or rooms-worker guest), storedGuestSecret, newGuestRoomSlug
├── decode-failures.ts     # onRoomDecodeFailure: listeners for server frames the socket couldn't decode (kind + error); game-shell's error reporter sends them
├── use-room-socket.ts     # useRoomSocket: socket lifecycle, decoded events, latest snapshot, rejection toasts (none for `duplicate_intent`), send(); `unavailable` after UNAVAILABLE_AFTER (3) failed tries in a row
├── connection-badge.tsx   # <ConnectionBadge>: "Connecting…" / "Live" / "Reconnecting…" / "Unavailable"
├── room-wait-notice.tsx   # <RoomWaitNotice>: a game's waiting line before its first view, or "Can't reach the game server" once unavailable
├── use-open-games.ts      # useOpenGames: the rooms-worker Lobby, polled while the tab is visible
├── use-quick-match.ts     # useQuickMatch: longest-waiting public Room, or a fresh public one; the app navigates
├── open-game-tables.ts    # Pure Open games filter (full Royalty tables)
├── use-room-chat.ts       # useRoomChat (a Room's chat state, fed any socket's events), useChatActions (chat intents over its send), chatRejectionCopy
├── chat-panel.tsx         # <ChatPanel>: timeline, typing indicator and input for a Member (disabled with a reason via `sendBlocked`), a footer for a Spectator; `draft` when the page holds it
├── chat-draft.ts          # useChatDraft: the message being typed, held by a page that shows its chat twice or in a panel that unmounts (Royalty's phone sheet)
├── chat/                  # Internal: room-events (guards), room-store (TanStack Store fold), keyed-timers, sender-name (display name or a neutral fallback, never an id), message-list, message-input, typing-indicator
└── styles.css             # Tailwind @source for the package (exported as ./styles.css)
```
