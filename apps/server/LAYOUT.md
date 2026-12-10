# apps/server layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── index.ts            # Hono app entry — composes oRPC, auth, room WS upgrade
├── client-errors.ts    # logClientError: a browser's crash report (POST /client-errors, room-server's beacon) as a `client_errors` counter, a span event and a log line
├── room-kinds.ts       # gameRoomKinds: the game Room kinds this server hosts (satisfies GameRoomKinds) + .test.ts
├── migrate.ts          # Applies @projects/db's migrations to DATABASE_URL, then exits (the container runs it before index.ts)
├── telemetry.ts        # OpenTelemetry SDK (OTLP/HTTP traces + metrics) when OTEL_EXPORTER_OTLP_ENDPOINT is set
├── royalty-archive-sink.ts # Writes finished Royalty Game archives to ROYALTY_ARCHIVE_DIR (set via setSignalSink)
└── __tests__/          # vitest setup
test-bun/               # bun:test WS/room and account integration (run via `test:bun`); slow-test.ts: slowIt / slowBeforeAll, the named longer limits
load-test/              # Load generator: simulated tic-tac-toe or Royalty players (`bun load` from the root)
```
