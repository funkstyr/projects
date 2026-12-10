# packages/room-server layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── client-error-beacon.ts     # clientErrorBeacon: POST /client-errors (apps/server, rooms-worker): allowed Origin, 20 a minute per client (429), 8 KB (413), the report's shape (400), then log → 204
├── room-actor.ts              # RoomActor: attach/detach, intent → reducer → event broadcast, caps, spectators
├── room-actor-persistence.ts  # Event log write, log + members load on first attach
├── room-step.ts               # Pure, shared with the rooms-worker: one reducer step (stepRoom), view/rejection/server envelopes, replayLog, the per-kind log cap (prunedPositions)
├── recent-events.ts           # RecentEvents: a newcomer's snapshot window, each kind's newest SNAPSHOT_EVENTS_PER_KIND (100), so game traffic can't crowd out chat
├── room-registry.ts           # Slug → actor lookup/creation (getOrCreateActorBySlug)
├── room-kinds.ts              # RoomKind → RoomKindModule: chat built in; the app registers game kinds at startup (registerRoomKinds); a Royalty Room also takes chat (hostedModule, also the rooms-worker's)
├── kind-dispatch.ts           # Pure: dispatchByKind — one module from a Room's kind plus companion kinds, routing each intent by its kind prefix
├── ws-upgrade.ts              # Bun WS upgrade + message routing into the actor
├── chat-kind.ts               # chatRoomKind: chat's reducer + intent policy (send budget, typing debounce)
├── chat-reducer.ts            # Reducer for the "chat" Room kind
├── driver-loop.ts             # One pending driver tick per Room; ScheduleFn (setTimeout or a test's manual scheduler)
├── room-metrics.ts            # OpenTelemetry instruments (connections, joins, intents, latency, events, games) labelled by Room kind
├── member-presence.ts         # Member rows, online/offline, slot allocation
├── invariant-mode.ts          # applyInvariantMode(NODE_ENV): the Bun server's runtime invariants log `invariant_failed` in production, throw otherwise
├── next-room.ts               # Pure, shared with the rooms-worker: Play again's gates (closedRoomRejection, nextRoomToCheck, nextRoomRejection)
├── next-room-lookup.ts        # loadNextRoomFacts: the Room a Play again names, from the `room` table
├── auth-revalidate.ts         # Per-connection better-auth session re-check cache
├── checked-ids.ts             # memberId / storedPosition / checkedSlug / hostIntentId: an outside id checked by its schema (kept out of DB modules for `ark check`)
├── actor-clock.ts             # Bridges the actor's injected `now` into Effect's Clock
├── intent-dedupe.ts           # Pure: the last SEEN_INTENTS_CAP (256) (user, intent id) pairs a Room took (repeatedIntent → duplicate_intent), shared with the rooms-worker
├── send-rate-limit.ts         # Pure: per-Member rolling send budgets (rateLimitRejection), shared with the rooms-worker
├── debounce.ts                # Pure: a sender's debounced event (chat typing) at most once per window, shared with the rooms-worker
├── ttl.ts                     # 24h disconnect TTL + sweeper
├── slug.ts                    # Opaque 10-char Room slugs + one-retry insert (used by `@projects/api` room.create)
├── origin.ts                  # Pure: allowed-origin list parsing + WS handshake check, exact or one-label `*` (Bun server and rooms-worker)
├── types.ts                   # The Bun host's own shapes: RoomServerDb, Connection, AuthRevalidator (kind types are in room-protocol/room-kind)
├── sim/                       # The actor's simulation harness (tests only, `room-actor.sim.test.ts`): a seeded scheduler owning time, timers and the order DB calls complete (_sim-scheduler, _gated-client), rounds of concurrent steps (_sim-steps), invariants after each (_sim-invariants, _watcher, _vacate-check), the races found so far, each pinned by a seed (_known-races)
├── _ids-test-utils.ts         # uid / cid / pos / iid / slugOf: branded ids for tests, so none casts
└── _test-utils.ts, _room-actor-test-utils.ts,
    _metrics-test-utils.ts     # Temp-DB, actor and in-memory meter harnesses for tests
```
