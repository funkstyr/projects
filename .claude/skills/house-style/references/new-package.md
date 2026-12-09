# Creating a new package

Part of the [house-style](../SKILL.md) skill.

**Use the generator. Don't hand-write boilerplate.**

```sh
bun turbo gen package
```

Prompts: kebab-case name, flavor (`lib` or `ui`), and (for `ui`) whether to depend on `@projects/core-ui`. Non-interactive: `bun turbo gen package --args my-pkg ui true`.

The generator scaffolds `packages/<name>/` with `package.json`, `tsconfig.json` (extends the lib preset, so `isolatedDeclarations` is on), `src/tsconfig.json` (the tests' project), `tsdown.config.ts` and `vitest.config.ts` (both two-line files that delegate to a preset from `@projects/config`), a starter duck source + test file, and (for `ui`) `styles.css`. The `ui` flavor's jsdom + localStorage shim is wired in by the shared vitest preset, not a per-package `vitest.setup.ts`. Run `bun install` after.

**Flavors:**

| Flavor | Test env | Includes                                                |
| ------ | -------- | ------------------------------------------------------- |
| `lib`  | node     | tsdown for node, no React                               |
| `ui`   | jsdom    | React + Tailwind peers, `styles.css`, localStorage shim |

## Adding a new duck-file export

Each new file in `src/` (other than tests) needs an entry in `package.json#exports`. Use:

```sh
bun turbo gen export
```

Prompts for the package directory (e.g. `royalty`) and the duck filename without extension (e.g. `use-game`). It appends `"./<duck>": { "types": "./dist/<duck>.d.ts", "import": "./dist/<duck>.js" }` to the exports map.

`bun check:exports` (part of `bun check` and CI) fails when the exports map and the build disagree: an export pointing at a `dist` file the package's tsdown entries don't produce (e.g. a component in a subfolder under the browser preset, which only builds top-level `src/*.ts(x)`), or a top-level `src` file (not a test) with no export. A top-level file that is deliberately internal goes in the package's `package.json#unexported` list (`"unexported": ["src/scoring.ts"]`). The check reads sources and each `tsdown.config.ts`, so it needs no build.
