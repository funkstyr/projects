# TypeScript config: presets and isolatedDeclarations

Part of the [house-style](../SKILL.md) skill.

Base config is `packages/config/tsconfig.base.json`. All strict flags are on:

- `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`
- `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noImplicitOverride`
- `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`
- `noUncheckedSideEffectImports`, `erasableSyntaxOnly`, `verbatimModuleSyntax`
- `allowUnreachableCode: false`, `allowUnusedLabels: false`

Workspaces extend a preset rather than the base directly, so a package `tsconfig.json` restates nothing:

| Preset                       | For                                                 | Adds to the base                                                                                                                                             |
| ---------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tsconfig.lib.json`          | Library packages (`tsc --build` emits `dist/*.d.ts`) | `composite`, declaration-only emit `src/` → `dist/`, `isolatedDeclarations: true`; excludes `*.test.*`, `*.spec.*` and `_*` files (test utils) from the project |
| `tsconfig.src.json` | Each library package's `src/tsconfig.json` (`extends: ["../tsconfig.json", "@projects/config/tsconfig.src.json"]`) | `noEmit`, every file under `src/`: tests get the package's own settings (DOM, React, strictness) in the linter and editors, and `check-types` type-checks them (`tsc --build && tsc --noEmit -p src`) |
| `tsconfig.react-lib.json`    | React library packages                              | The lib preset plus `jsx`, DOM `lib`, React `types`, and `.tsx` sources                                                                                      |
| `tsconfig.vite-app.json`     | Vite SPAs (`apps/web`, `apps/static`)               | `noEmit`, DOM `lib`, `vite/client` types, the `@/*` → `src/*` path alias                                                                                     |

The presets use `${configDir}` so `src`, `dist` and the path alias resolve against the extending workspace, not `packages/config`.

`isolatedDeclarations` is on in the lib presets (apps `noEmit` and can't use it). Packages built around schema/framework builders turn it off explicitly in their own `tsconfig.json`, with a comment — see [the schema-builder caveat](#schema-builders-and-isolateddeclarations) below. Currently on in `royalty`, `tic-tac-toe` and `idle-rpg`. See [the recipe](#enabling-isolateddeclarations-on-a-library-package) below.


## Enabling `isolatedDeclarations` on a library package

`isolatedDeclarations` makes `.d.ts` emit a per-file operation with no cross-file inference. That lets bundlers like `tsdown` emit declarations without running TS, parallelizes the work, and turns accidental public-API drift into a compile error. The repo target is **on for every library package that ships types**.

Apps (`web`, `server`) `noEmit` and can't use the flag. Don't try.

New packages get the flag automatically: `turbo gen package` writes a `tsconfig.json` that only extends the lib preset. The recipe below is for **retrofitting** an existing package that has it off:

1. In the package `tsconfig.json`, delete the `"isolatedDeclarations": false` override (and its comment), leaving `{ "extends": "@projects/config/tsconfig.lib.json" }` (or `tsconfig.react-lib.json`).
   The preset already excludes test files from the project: the native compiler (`tsc` 7, formerly `tsgo`) has failed to resolve `vitest` imports when `isolatedDeclarations` is on, and it keeps `*.test.d.ts` out of `dist/`. The trade-off: `tsc` doesn't type-check library test files.
2. Run `bun tsc --build --force` from the package directory. The remaining errors are missing return types on **exported** declarations only. Internal helpers and unexported sub-components are unaffected.
3. Fix each export. For React components, the idiom is:

   ```ts
   import { type JSX, useCallback, useState } from "react";

   export function MyComponent(): JSX.Element {
     /* ... */
   }
   ```

   `verbatimModuleSyntax` is on, so use the inline `type` modifier rather than a separate `import type` line.

4. For pure functions, just annotate the return type. Most engine/util code in this repo already has them.
5. Verify with `bun check-types` (turbo, full repo) and the package's tests (`bunx vitest run` from the package — not `bun test`, which uses Bun's runner and doesn't honor the vitest setup).

Per-package cost for hand-written code is typically 1–3 annotations. **For packages built around schema/DSL builders, the flag is impractical — read on.**

## Schema builders and `isolatedDeclarations`

The flag fights any library whose value proposition is _inferring complex types from a declarative config_. There's no per-file escape hatch (TS follows imports; the flag applies project-wide).

Builders in this codebase that block `isolatedDeclarations`:

| Package         | Builder                                                            | Why it blocks                                                                                                |
| --------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `db`            | `drizzle-orm` `sqliteTable(...)`                                   | Each table's type is inferred from its column definitions; annotating requires writing the full schema twice |
| `auth`          | `better-auth` `betterAuth({...})`                                  | Same shape — config object → inferred auth instance type                                                     |
| `api`           | `oRPC` router/procedure builders                                   | Same — chained builders produce complex inferred types                                                       |
| `env`           | `@t3-oss/env-core` `createEnv({...})` with zod schemas             | Same                                                                                                         |
| `core-ui`       | `class-variance-authority` `cva(...)` + Radix/Base-UI `forwardRef` | Same — variant configs and ref-forwarding generics                                                           |
| `workout-timer` | `arktype` `type({...})` schemas                                    | Same                                                                                                         |
| `room-protocol` | `arktype` `type({...})` schemas                                    | Same                                                                                                         |
| `room-server`   | `arktype` schemas + Effect `Data.TaggedError(...)` / `Context.Service` classes | Same, plus class `extends` clauses that are call expressions                                     |

**Rule of thumb**: if the package's public surface is "hand-written types and functions" → enable `isolatedDeclarations`. If it's "a config object passed to a framework builder, with the return value re-exported" → don't.

Forcing it anyway means duplicating the schema in a type annotation — defeats the builder's whole point and creates a sync hazard on every schema edit.
