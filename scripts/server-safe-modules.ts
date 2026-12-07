// The game-package modules that must import no React, DOM or UI module,
// as globs from the repo root. oxlint.config.ts bans UI imports in them, and
// scripts/import-closure.test.ts checks that each list holds every module its
// modules import, since no-restricted-imports doesn't follow imports.
export const SERVER_SAFE_MODULES = {
  // The Room kinds: registered by apps/server and bundled into the
  // rooms-worker (workerd), with everything they import.
  worker: [
    "packages/royalty/src/room-kind/**",
    "packages/royalty/src/room.ts",
    "packages/royalty/src/room-signals.ts",
    "packages/royalty/src/game-archive.ts",
    "packages/royalty/src/engine.ts",
    "packages/royalty/src/bot.ts",
    "packages/royalty/src/seat-occupancy.ts",
    "packages/royalty/src/strategy/**",
    // Single files from directories that also hold components and hooks.
    "packages/royalty/src/card/card-labels.ts",
    "packages/royalty/src/seat/seat-utils.ts",
    "packages/royalty/src/tribute/tribute-bundle.ts",
    "packages/tic-tac-toe/src/room-kind/**",
    "packages/tic-tac-toe/src/room.ts",
    "packages/tic-tac-toe/src/engine.ts",
  ],
  // Pure engines (see each package's CLAUDE.md).
  engine: [
    "packages/idle-rpg/src/engine/**",
    "packages/idle-rpg/src/content/**",
    "packages/idle-rpg/src/progression/**",
    // Single files from the combat duck, which also holds the Combat tab's components.
    "packages/idle-rpg/src/combat/combat-stats.ts",
    "packages/idle-rpg/src/combat/drop-roll.ts",
    "packages/idle-rpg/src/combat/fight-math.ts",
    "packages/idle-rpg/src/combat/kill-xp.ts",
    "packages/workout-timer/src/engine.ts",
  ],
  // @projects/spacetraders-api's `./sdk` entry (server, scripts): the generated SDK and
  // the hand-written client wrappers, with no React or @tanstack/react-query.
  sdk: [
    "packages/spacetraders-api/src/sdk.ts",
    "packages/spacetraders-api/src/lib/configure.ts",
    "packages/spacetraders-api/src/lib/error-body.ts",
    "packages/spacetraders-api/src/lib/rate-limit.ts",
    "packages/spacetraders-api/src/gen/index.ts",
    "packages/spacetraders-api/src/gen/client.gen.ts",
    "packages/spacetraders-api/src/gen/sdk.gen.ts",
    "packages/spacetraders-api/src/gen/types.gen.ts",
    "packages/spacetraders-api/src/gen/client/**",
    "packages/spacetraders-api/src/gen/core/**",
  ],
} as const;
