# packages/room-protocol

Wire protocol for realtime **Rooms**: arktype schemas for the intent/event envelopes, per-kind payloads, and shared limits. Pure, with no I/O, so both `@projects/room-server` and web clients import it.

Domain terms (Room, Member, Spectator, Intent, Event, durable/transient lanes) are defined in `apps/server/CONTEXT.md`.

## Layout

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
├── limits.ts          # MEMBERSHIP_CAP, send rate-limit constants (shared with UI copy)
└── wire-fixtures.test.ts # Every frame in fixtures/ still decodes; every kind has one

fixtures/
├── intents/           # <kind>.<variant>.json — one client → server frame each
└── events/            # <kind>.<variant>.json — one server → client frame each
```

Each module has a co-located `*.test.ts`.

## Subpath exports

`./envelope`, `./ids`, `./chat`, `./system`, `./rejections`, `./member-events`, `./room-intents`, `./royalty`, `./tictactoe`, `./limits`, `./kinds`, `./room-kind`.

## Commands

| Command                                            | Purpose                            |
| -------------------------------------------------- | ---------------------------------- |
| `bun --filter @projects/room-protocol dev`         | tsdown --watch                     |
| `bun --filter @projects/room-protocol build`       | tsdown                             |
| `bun --filter @projects/room-protocol test`        | vitest run                         |
| `bun --filter @projects/room-protocol check-types` | tsc --build && tsc --noEmit -p src |

## Conventions

- **Adding a kind** means adding its payload schema to the feature module and registering it in `kinds.ts`, including whether it is durable, whether Spectators receive it and (for intents) whether it is `systemOnlyIntent`. An unregistered kind fails `decodeIntent`.
- **One schema per kind, no union.** Each `intentSchemas` / `eventSchemas` entry is its kind's full-envelope Type, and there is no runtime union of all kinds (`KnownIntent` / `KnownEvent` are types only). The apps precompile these (ADR 0013), so write each as a plain definition from static values: no wrappers or helpers that build Types at runtime.
- **`room-kind.ts` is the one spelling of `RoomKind`** (`ROOM_KINDS`): `@projects/db`'s `room.kind` column and the create-Room API take it from here. It also holds the contract a Room kind implements for the hosts (`RoomKindModule`: reducer, optional driver, `vacate`, `memberCap`, `hasOpenSeat`, `table`, `intentPolicy`, `metrics`). It's types only (plus the kind list and `eraseState`) so game packages can implement it without depending on a host; `@opentelemetry/api` is a type-only dependency for the `metrics` hook.
- **The kind contract is variance-sound.** Its function members are properties, not methods (oxlint `typescript/method-signature-style`, repo-wide), so tsc checks their parameters contravariantly: a module, reducer or driver for one state isn't one for another, and a reducer takes every `ActorIntent` (switching on `kind`, refusing others' as `unsupported_intent`) rather than only its own. Hosts hold modules at `unknown` state, and `eraseState` is the one place that happens: the registries and tests call it, never a cast. `room-kind.test.ts` holds the contract with type tests.
- Intents carry no authoritative facts (`id`, `ts`, `from`); the server assigns them on the event.
- **Rejection reasons are a closed set** (`rejections.ts`): the host's, chat's, Royalty's and tic-tac-toe's lists. Reducers return `ReducerResult`'s failure with a `RejectionReason` (a kind may narrow it, e.g. `KindRejection<"royalty">`), hosts send only those, and `intent_rejected` decodes only those, so renaming or dropping one fails tsc in every host that sends it and every client that words it (`chatRejectionCopy`, each game's copy). A new reason goes in its list first. `decodeIntent` refuses a frame as `invalid_json`, `invalid_intent` or `unknown_intent_kind`, with what was wrong in `detail` (the schema's summary, or the kind), which hosts pass on for logs.
- **Ids are branded** (`ids.ts`): the wire schemas use `userId`, `intentId`, `eventPosition` and `roomSlug`, and every exported type (`KnownIntent`, `KnownEvent`, the envelopes, the kind contract in `room-kind.ts`, every payload type) is its schema's `infer`, so it carries `UserId`, `IntentId`, `EventPosition` and `RoomSlug` and two can't be swapped. A frame is built from branded values: decoded, or minted where they enter with the schema's `.assert` (a route's slug, a fresh intent id) or a non-throwing check that answers "no Room". A reducer stamps `UNPLACED_POSITION` on what it emits; its host places it. `parseKnownEvent` takes an envelope's `inferIn`. Two fields stay plain on purpose: an envelope's `from` (still `"string | null"`) and `intent_rejected`'s `intentId`, which is empty when a frame had none. New id fields use the `ids.ts` schemas.
- Limits that the UI quotes live in `limits.ts`, so client copy and server enforcement can't drift.
- **Wire fixtures are append-only.** Old frames keep arriving: deployed clients and the rooms-worker update separately, and the rooms-worker replays its stored event log on every load. `fixtures/` holds one frame per file, named `<kind>.<variant>.json`; `wire-fixtures.test.ts` decodes every one and fails if a registered kind has none. When a message changes, keep every existing file (a `.current` file simply becomes one of the old shapes) and add one for the new shape, named for what it adds (e.g. `royalty.seat_changed.with-rotation.json`). Never edit or delete a fixture to make a schema change pass: make the new field optional instead. `bun check:wire-fixtures` (in `bun check` and CI) fails on any edited, deleted or renamed fixture since the merge base with `origin/main`. A new kind needs its fixture in the same change.
