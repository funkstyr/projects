# packages/env

Typed environment variables, split by runtime surface: `server.ts` is a `@t3-oss/env-core` schema (classic zod); `web.ts` checks its vars by hand.

## Exports

| Export                 | Use from                                      |
| ---------------------- | --------------------------------------------- |
| `@projects/env/server` | `apps/server`, `packages/auth`, `packages/db` |
| `@projects/env/web`    | `apps/web`, `apps/static`                     |

## Commands

| Command                                  | Purpose                            |
| ---------------------------------------- | ---------------------------------- |
| `bun --filter @projects/env dev`         | tsdown --watch                     |
| `bun --filter @projects/env build`       | tsdown                             |
| `bun --filter @projects/env check-types` | tsc --build && tsc --noEmit -p src |
| `bun --filter @projects/env test`        | vitest run (`web.test.ts`)         |

## Conventions

- **Never read `process.env` directly anywhere in the monorepo.** Import the typed schema from this package.
- `server` vars must not leak into web bundles — keep `server.ts`'s schema separate from `web.ts`.
- Web vars must be prefixed per the framework's public-var convention (e.g. `VITE_*`).
- **`web.ts` imports no schema library.** It's in every web app's entry chunk, so `parseWebEnv` checks its vars by hand (two URLs, and `VITE_GUEST_ROOM_CHAT`: `on`, or off when unset) (`new URL`, not `URL.canParse`, for Safari 16; empty counts as unset, values are trimmed, a bad value throws naming the var); tests in `web.test.ts`. A new web var gets a line there and a test, not zod.
- Adding a new var: declare it in the appropriate file, document its purpose, and update local `.env*` examples.
