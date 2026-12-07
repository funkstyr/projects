# packages/env

`@t3-oss/env-core` schemas for environment variables, split by runtime surface.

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

## Conventions

- **Never read `process.env` directly anywhere in the monorepo.** Import the typed schema from this package.
- `server` vars must not leak into web bundles — keep `server.ts`'s schema separate from `web.ts`.
- Web vars must be prefixed per the framework's public-var convention (e.g. `VITE_*`).
- `web.ts` uses `zod/mini` (`_default(url(), …)`, `optional(…)`), not classic zod: it's in `apps/web`'s entry chunk, and classic zod's chainable schemas pull in the whole library (~35 kB raw more). `server.ts` keeps classic zod.
- Adding a new var: declare it in the appropriate file, document its purpose, and update local `.env*` examples.
