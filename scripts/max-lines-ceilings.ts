// The files allowed past house style's 400-line split warning (oxlint `max-lines`), each with a
// hard ceiling: an error at its size when set (blank lines and comments not counted), so it can't
// grow, and lowered as it shrinks (scripts/max-lines-ceilings.test.ts holds each source file's
// ceiling at its current size). Imported by oxlint.config.ts. Cohesion beats size (house-style
// skill): each is one concern whose contents would all move together; split before raising one.

export const TEST_FILES = "**/*.{test,spec}.{ts,tsx}";

export const MAX_LINES_CEILINGS = {
  // Tests: one behaviour per case; long suites are data, not tangles. One ceiling for all, at
  // the largest suite's size (packages/royalty/src/engine.test.ts).
  [TEST_FILES]: 1211,
  // Pure card-game engine: ~30 small related functions, no I/O.
  "packages/royalty/src/engine.ts": 697,
  // One Room actor class: attach/submit/detach plus its private helpers.
  "packages/room-server/src/room-actor.ts": 790,
} as const satisfies Record<string, number>;
