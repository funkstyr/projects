# packages/room-protocol layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── ids.ts             # Branded wire ids: UserId, IntentId, EventPosition, RoomSlug (schemas) and ConnectionId (type only)
├── envelope.ts        # intentEnvelope (client → server) / eventEnvelope (server → clients)
├── kinds.ts           # Registry of every intent/event kind: decodeIntent, decodeEvent, parseKnownEvent, durable flag, spectator visibility
├── chat.ts            # chat.* payloads (send_message, message_sent, typing)
├── member-events.ts   # member_joined / left / online / offline / renamed payloads
├── room-intents.ts    # Room-level intents (leave) and host events (room.closed, room.next)
├── royalty.ts         # royalty.* payloads (Player intents incl. tribute_ask/return, bot_tick, vacate, game_started/ended, hand_played, passed, seat_changed, tribute_started/asked/hit/miss/returned, state_snapshot Table)
├── tictactoe.ts       # tictactoe.* payloads (move, rematch, moved, game_started, state_snapshot board)
├── system.ts          # room_snapshot, intent_rejected (reason: one of REJECTION_REASONS; optional detail), RoomMember
├── rejections.ts      # Every rejection reason: HOST_REJECTIONS, each kind's (KIND_REJECTIONS), RoomRejection<K>, RejectionReason
├── room-kind.ts       # ROOM_KINDS / RoomKind and the kind ↔ host contract: RoomReducer, RoomDriver, signals, RoomKindModule (types only)
├── invariant.ts       # invariant(condition, name): throws by default (tests, dev, Previews); a production host reports it as invariant_failed
├── limits.ts          # MEMBERSHIP_CAP, send rate-limit constants (shared with UI copy)
└── wire-fixtures.test.ts # Every frame in fixtures/ still decodes; every kind has one

fixtures/
├── intents/           # <kind>.<variant>.json — one client → server frame each
└── events/            # <kind>.<variant>.json — one server → client frame each
```
