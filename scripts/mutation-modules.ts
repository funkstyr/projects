// The pure cores mutation testing covers (scripts/mutation.ts), each scored
// on its own in mutation-baseline.json. `watch` decides which of them a PR's
// labelled run tests: a module's own files and the tests written for it.
import type { MutationModule } from "./mutation-ratchet";

const royalty = "packages/royalty";
const roomServer = "packages/room-server";
const worker = "apps/rooms-worker";

// room-step's property test reads room-protocol's wire fixtures from beside
// this package, which a sandbox copy of it can't reach.
const roomServerInPlace = { pkg: roomServer, inPlace: true } as const;

export const MUTATION_MODULES: ReadonlyArray<MutationModule> = [
  {
    name: "royalty/engine",
    pkg: royalty,
    mutate: ["src/engine.ts"],
    watch: ["src/engine.ts", "src/engine*.test.ts"],
  },
  {
    name: "royalty/reducer",
    pkg: royalty,
    mutate: ["src/room-kind/reducer.ts"],
    watch: ["src/room-kind/reducer*.ts"],
  },
  {
    name: "royalty/tribute",
    pkg: royalty,
    mutate: ["src/room-kind/tribute.ts"],
    watch: ["src/room-kind/tribute.ts", "src/room-kind/reducer.tribute.test.ts"],
  },
  {
    name: "royalty/scoring",
    pkg: royalty,
    mutate: ["src/scoring.ts"],
    watch: ["src/scoring*.ts"],
  },
  {
    name: "tic-tac-toe/engine",
    pkg: "packages/tic-tac-toe",
    mutate: ["src/engine.ts"],
    watch: ["src/engine*.ts"],
  },
  {
    name: "workout-timer/engine",
    pkg: "packages/workout-timer",
    mutate: ["src/engine.ts"],
    watch: ["src/engine*.ts"],
  },
  {
    name: "idle-rpg/engine",
    pkg: "packages/idle-rpg",
    mutate: ["src/engine/*.ts", "!src/engine/*.test.ts"],
    watch: ["src/engine/*.ts"],
  },
  {
    name: "room-server/room-step",
    ...roomServerInPlace,
    mutate: ["src/room-step.ts"],
    watch: ["src/room-step*.ts"],
  },
  {
    name: "room-server/send-rate-limit",
    ...roomServerInPlace,
    mutate: ["src/send-rate-limit.ts"],
    watch: ["src/send-rate-limit*.ts"],
  },
  {
    name: "room-server/ttl",
    ...roomServerInPlace,
    mutate: ["src/ttl.ts"],
    watch: ["src/ttl*.ts"],
  },
  {
    name: "room-server/room-registry",
    ...roomServerInPlace,
    mutate: ["src/room-registry.ts"],
    watch: ["src/room-registry*.ts"],
  },
  {
    name: "rooms-worker/event-log",
    pkg: worker,
    mutate: ["src/event-log.ts"],
    watch: ["src/event-log*.ts"],
  },
  {
    name: "rooms-worker/room-session",
    pkg: worker,
    mutate: ["src/room-session.ts"],
    watch: ["src/room-session*.ts"],
  },
  {
    name: "rooms-worker/lobby-directory",
    pkg: worker,
    mutate: ["src/lobby-directory.ts"],
    watch: ["src/lobby-directory*.ts"],
  },
];
