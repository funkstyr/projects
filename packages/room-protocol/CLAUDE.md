# packages/room-protocol

Wire protocol for realtime **Rooms**: arktype schemas for the intent/event envelopes, per-kind payloads, and shared limits. Pure, with no I/O, so both `@projects/room-server` and web clients import it.

Domain terms (Room, Member, Spectator, Intent, Event, durable/transient lanes) are defined in `apps/server/CONTEXT.md`.

## Layout

The file tree, with a line on each file, is in [LAYOUT.md](LAYOUT.md).

Each module has a co-located `*.test.ts`.

## Subpath exports

`./envelope`, `./ids`, `./invariant`, `./chat`, `./system`, `./rejections`, `./member-events`, `./room-intents`, `./royalty`, `./tictactoe`, `./limits`, `./kinds`, `./room-kind`.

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
- **The kind contract is variance-sound.** Its function members are properties, not methods (oxlint `typescript/method-signature-style`, repo-wide), so tsc checks their parameters contravariantly: a module, reducer or driver for one state isn't one for another, and a reducer takes every `ActorIntent` rather than only its own: it refuses others' as `unsupported_intent` behind `inNamespace(intent, "<kind>")`, then switches over its own with no fallback `default:` (oxlint `switch-exhaustiveness-check`), so a new kind fails lint where it isn't handled. `redact` returns null for an event no client may see, and hosts send it nobody. Hosts hold modules at `unknown` state, and `eraseState` is the one place that happens: the registries and tests call it, never a cast. `room-kind.test.ts` holds the contract with type tests.
- Intents carry no authoritative facts (`id`, `ts`, `from`); the server assigns them on the event.
- **Rejection reasons are a closed set** (`rejections.ts`): the host's, chat's, Royalty's and tic-tac-toe's lists. Reducers return `ReducerResult`'s failure with a `RejectionReason` (a kind may narrow it, e.g. `KindRejection<"royalty">`), hosts send only those, and `intent_rejected` decodes only those, so renaming or dropping one fails tsc in every host that sends it and every client that words it (`chatRejectionCopy`, each game's copy). A new reason goes in its list first. `decodeIntent` refuses a frame as `invalid_json`, `invalid_intent` or `unknown_intent_kind`, with what was wrong in `detail` (the schema's summary, or the kind), which hosts pass on for logs.
- **Ids are branded** (`ids.ts`): the wire schemas use `userId`, `intentId`, `eventPosition` and `roomSlug`, and every exported type (`KnownIntent`, `KnownEvent`, the envelopes, the kind contract in `room-kind.ts`, every payload type) is its schema's `infer`, so it carries `UserId`, `IntentId`, `EventPosition` and `RoomSlug` and two can't be swapped. A frame is built from branded values: decoded, or minted where they enter with the schema's `.assert` (a route's slug, a fresh intent id) or a non-throwing check that answers "no Room". A reducer stamps `UNPLACED_POSITION` on what it emits; its host places it. `parseKnownEvent` takes an envelope's `inferIn`. Two fields stay plain on purpose: an envelope's `from` (still `"string | null"`) and `intent_rejected`'s `intentId`, which is empty when a frame had none. New id fields use the `ids.ts` schemas.
- **Runtime invariants** (`invariant.ts`): `invariant(condition, name, detail)` checks a fact a Room must keep where it could break (an append, a step, a value read back from storage). It throws an `InvariantError` unless the host called `reportInvariantsTo` at startup, which production hosts do (the rooms-worker when its `INVARIANTS` var is `log`, the Bun server when `NODE_ENV` is `production`, through room-server's `invariant-mode`): then it logs `invariant_failed` at error level and answers false, so the caller falls back. Tests, dev and Previews throw. `detail` holds plain values only, never cards or secrets.
- Limits that the UI quotes live in `limits.ts`, so client copy and server enforcement can't drift.
- **Wire fixtures are append-only.** Old frames keep arriving: deployed clients and the rooms-worker update separately, and the rooms-worker replays its stored event log on every load. `fixtures/` holds one frame per file, named `<kind>.<variant>.json`; `wire-fixtures.test.ts` decodes every one and fails if a registered kind has none. When a message changes, keep every existing file (a `.current` file simply becomes one of the old shapes) and add one for the new shape, named for what it adds (e.g. `royalty.seat_changed.with-rotation.json`). Never edit or delete a fixture to make a schema change pass: make the new field optional instead. `bun check:wire-fixtures` (in `bun check` and CI) fails on any edited, deleted or renamed fixture since the merge base with `origin/main`. A new kind needs its fixture in the same change.
