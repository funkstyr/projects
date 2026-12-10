# packages/config

Shared build/test/typecheck config. **No runtime code.** Every other workspace devDepends on it.

## Exports

| Export                                     | Purpose                                                                                                                                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@projects/config/tsconfig.base.json`      | Base tsconfig — strict flags; every preset below extends it                                                                                                                                                  |
| `@projects/config/tsconfig.lib.json`       | Library package preset: composite `.d.ts` emit to `dist/`, tests and `_*` utils excluded                                                                                                                     |
| `@projects/config/tsconfig.react-lib.json` | The lib preset plus JSX, DOM `lib`, React `types`, `.tsx` sources                                                                                                                                            |
| `@projects/config/tsconfig.src.json`       | A package's `src/tsconfig.json` extends it after `../tsconfig.json`: all of `src/`, tests and `_*` utils included, `noEmit`. The type-aware linter, editors and `check-types`' `tsc --noEmit -p src` read it |
| `@projects/config/tsconfig.vite-app.json`  | Vite SPA preset (`apps/web`, `apps/static`): `noEmit`, DOM, `vite/client`, `@/*` alias                                                                                                                       |
| `@projects/config/tsdown`                  | Shared tsdown bundler config                                                                                                                                                                                 |
| `@projects/config/vitest`                  | Vitest presets: `nodePreset`, `browserPreset`, `uiPreset` (+ ui-sdk stubs), `uiAppPreset` (+ `@/*` alias)                                                                                                    |
| `@projects/config/vitest-setup-browser`    | Browser-mode vitest setup (jsdom + RTL)                                                                                                                                                                      |
| `@projects/config/vitest-setup-ui-sdk`     | Opt-in jsdom stubs (popover, layout, matchMedia with reduced motion) for ui-sdk agent tests; raises Testing Library's `findBy*`/`waitFor` timeout to the lazy-load one                                       |
| `@projects/config/lazy-load`               | `LAZY_LOAD_TIMEOUT_MS`, the one wait for a lazily loaded module in tests, and `waitForLazy` (`vi.waitFor` with it, for fake-timer tests)                                                                     |

## Gotchas

- A change here ripples through **every** workspace — bump deliberately and run `bun check` before committing.
- No `dist/` — this package ships sources directly (tsconfig is JSON, configs are `.js`/`.ts`).
- The tsconfig presets write paths as `${configDir}/…` so they resolve against the extending workspace. A plain `./src` there would point at `packages/config/src`.
- `tsc --build` doesn't notice a preset change that only flips an option; after editing a preset, delete the packages' `dist/` (or `tsc --build --force`) before trusting a green `check-types`.
- The vitest presets pin `TZ=UTC` and `LANG`/`LC_ALL=en_US.UTF-8` (in the config process, so forked workers inherit it, and as `test.env`): a date or number renders the same on any machine. A test must not set `TZ` itself; code that needs another zone takes it as input (spacetraders' `formatDeadline`).
- The presets exclude `**/.stryker-tmp/**` (a mutation sandbox) on top of Vitest's defaults. A workspace's own `exclude` and `env` add to the preset's rather than replace them; every other override key replaces.
- Under GitHub Actions the vitest presets set `reporters` so each workspace's job summary is titled `Vitest: <package name>` (read from the cwd's `package.json`). Elsewhere they leave `reporters` out entirely: even `reporters: undefined` replaces Vitest's defaults and silences the run.
- Don't add runtime helpers here. If you need shared runtime code, create a new package.
