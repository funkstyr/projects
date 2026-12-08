# infra/observability

Local observability stack for the projects apps: **OTel Collector → Prometheus (metrics) + Tempo (traces) → Grafana**. One set of config files backs both Docker Compose and Kubernetes (kustomize). See ADR-0009.

## Layout

```
infra/observability/
├── compose.yaml                 # Docker Compose (OrbStack / Docker Desktop)
├── kustomization.yaml           # k8s base: ConfigMaps generated from the files below
├── k8s/                         # Deployments + Services (same names as Compose services)
├── otel-collector/config.yaml   # OTLP in (4317 gRPC, 4318 HTTP) → Prometheus + Tempo
├── prometheus/prometheus.yaml   # OTLP receiver config (no scrape targets), loads rules/
├── prometheus/rules/
│   ├── alerts.yaml              # SLO recording rules + alerts (see "Alerts and the SLO")
│   └── alerts.test.yaml         # promtool unit tests: each alert fires on synthetic series (`bun check:alerts`)
├── tempo/tempo.yaml             # Single-binary Tempo, local storage
└── grafana/
    ├── provisioning/            # Datasources (Prometheus, Tempo) + dashboard provider
    └── dashboards/
        ├── rooms.json           # "Rooms": health and engagement for every Room kind
        ├── royalty.json         # "Royalty": how people play — titles by table, pass rate, hand types, decision time, leave rate
        └── tictactoe.json       # "Tic-tac-toe": outcomes, rematches, game length
```

## Run it

**Docker Compose**

```sh
bun obs:up                     # Grafana http://localhost:3002, Prometheus :9090, Tempo :3200
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 bun dev:server
bun obs:down                   # add -v to the compose command to wipe data
```

**Kubernetes (kind, OrbStack, Docker Desktop…)**

```sh
kubectl apply -k infra/observability
kubectl -n observability port-forward svc/otel-collector 4318:4318
kubectl -n observability port-forward svc/grafana 3002:3000
```

## What's measured

| Metric (Prometheus name)               | Type      | From           | Labels                                                 |
| -------------------------------------- | --------- | -------------- | ------------------------------------------------------ |
| `room_created_total`                   | counter   | `packages/api` | `room_kind`                                            |
| `room_active`                          | gauge     | room-registry  | `room_kind`                                            |
| `room_connections`                     | gauge     | RoomActor      | `room_kind`                                            |
| `room_joins_total`                     | counter   | RoomActor      | `room_kind`, `room_role` (member/spectator)            |
| `room_intents_total`                   | counter   | RoomActor      | `room_kind`, `room_intent_kind`, `_outcome`, `_reason` |
| `room_intent_duration_milliseconds`    | histogram | RoomActor      | `room_kind`, `room_intent_kind`                        |
| `room_events_total`                    | counter   | RoomActor      | `room_kind`, `room_event_kind` (durable events)        |
| `room_games_started_total`             | counter   | RoomActor      | `room_kind`                                            |
| `room_games_finished_total`            | counter   | RoomActor      | `room_kind`, `room_game_outcome`                       |
| `room_game_duration_seconds`           | histogram | RoomActor      | `room_kind`, `room_game_outcome`                       |
| `room_game_moves`                      | histogram | RoomActor      | `room_kind`, `room_game_outcome`                       |
| `http_server_request_duration_seconds` | histogram | `@hono/otel`   | `http_route`, `http_response_status_code`              |

Game metrics come from each kind's reducer reporting `GameSignal`s (`@projects/room-protocol/room-kind`); the actor counts them. A new game kind gets the shared game metrics by returning `signals`, then can add its own dashboard next to `tictactoe.json`, linked to and from Rooms. Royalty also reports `royalty.*` signals that feed its own `royalty_*` metrics through its kind module's `metrics` hook (`packages/royalty/src/room-kind/metrics.ts`); `royalty.json` shows the same KPIs as the production Analytics Engine queries (`bun analytics:royalty`).

To fill the dashboards with realistic traffic, run `bun load` (see `apps/server/CLAUDE.md`). Its end-of-run report should match the counters here.

Traces: one span per HTTP request and one `room.intent <kind>` span per Member intent.

## Alerts and the SLO

**SLO: 99% of Room intents get a broadcast or a rejection within 500 ms.** `room_intent_duration_milliseconds` times every Member intent from receipt to its broadcast or rejection, and 500 is one of its bucket bounds (OTel's defaults), so the SLI is exact:

```promql
# SLI: the share of intents answered within 500 ms (recorded as room:intents_within_500ms:ratio_rate5m / _rate1h)
sum(rate(room_intent_duration_milliseconds_bucket{le="500"}[1h]))
  / sum(rate(room_intent_duration_milliseconds_count[1h]))

# Error budget left over 30 days (1 = untouched, 0 = spent)
1 - (1 - sum(increase(room_intent_duration_milliseconds_bucket{le="500"}[30d]))
       / sum(increase(room_intent_duration_milliseconds_count[30d]))) / 0.01
```

Prometheus evaluates `prometheus/rules/alerts.yaml` every 30s. There is no Alertmanager, so alerts show on Prometheus's Alerts page (`:9090/alerts`) and in Grafana under Alerting → Alert rules (the Prometheus datasource has `manageAlerts`).

| Alert                          | Fires when                                                                                                                                                     | For | Severity |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | -------- |
| `RoomIntentSloBurn`            | over 14.4% of intents took more than 500 ms over 1h **and** over 5m: the 1% budget burning 14.4× too fast (2% of 30 days' budget an hour)                      | 2m  | page     |
| `RoomIntentLatencyP95High`     | `histogram_quantile(0.95, sum by (le) (rate(room_intent_duration_milliseconds_bucket[5m])))` over 250 ms, half the SLO, so it warns first                      | 10m | warn     |
| `RoomIntentRejectionRatioHigh` | `room_intents_total{room_intent_outcome="rejected"}` over 20% of all intents (10m rates): a client out of step with the server, or a bot playing illegal moves | 10m | warn     |
| `ServerErrorRateHigh`          | `http_server_request_duration_seconds_count` with a `5..` status over 5% of requests (5m rates)                                                                | 5m  | page     |

Changing a rule: edit `alerts.yaml`, extend `alerts.test.yaml` so the alert fires on a series that breaks it and stays quiet on a healthy one, and run `bun check:alerts` (promtool `check rules` + `test rules`, from PATH or the compose file's Prometheus image through Docker; CI's `alert-rules` job, part of the required `check`). Compose mounts the file and kustomize makes it the `prometheus-rules` ConfigMap, mounted at `/etc/prometheus/rules`. A new rule file needs adding to both.

## Gotchas

- **Edit config here once.** Compose mounts these files and kustomize turns them into ConfigMaps; service names match, so nothing forks.
- **Count panels use `increase(x[$__range] anchored)`**, which gives exact counts. Plain `increase()` extrapolates and reads e.g. 5.34 games when 4 were played.
- Histogram buckets are cumulative (`le="6"` includes 5-move games). To show a count per bucket, subtract adjacent buckets, as the moves panel does.
- Prometheus runs with `created-timestamp-zero-ingestion`, so `increase()` counts a series' first events. Without it, low-traffic KPIs read 0.
- Metric names come from OTel names: dots become underscores, counters get `_total`, the unit becomes a suffix (`ms` → `_milliseconds`) and `{curly}` units are dropped.
- The k8s base is for **local** clusters: `emptyDir` storage and anonymous-admin Grafana. A hosted overlay needs PVCs, real Grafana auth and object storage for Tempo.
- The Cloudflare rooms-worker isn't wired in yet. Workers can export OTLP to a reachable Collector endpoint, which needs a hosted Collector.
