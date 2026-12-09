# Package refactor checklist

Part of the [house-style](../SKILL.md) skill. The largest current files are in [refactor-targets.md](../refactor-targets.md).

When refactoring a package to match this style:

1. **Inventory the largest files.** `wc -l packages/<pkg>/src/**/*.{ts,tsx} | sort -rn | head`.
2. **For each file > 200 lines, classify its exports.** Group them: components, hooks, pure utils, constants, types. A file that has more than one of these groups is a split candidate.
3. **Map features.** Sub-components that share props/state cluster into a feature directory. Standalone utilities go to a `<thing>-utils.ts` sibling.
4. **Move, don't rewrite.** Cut symbols to new files in a single commit per split. Don't change behavior in the same commit.
5. **Delete any `index.ts` you find.** Update imports to point at the concrete file.
6. **Tighten test scope.** When splitting a file, ask: does the existing test file still match? If a test reaches into newly-private internals, it was testing implementation — rewrite to use the public surface.
7. **Flip on `isolatedDeclarations`** _if_ the package's public surface is hand-written code (pure functions, types, simple components) — not if it wraps a schema/DSL builder (see the [caveat table](typescript-config.md#schema-builders-and-isolateddeclarations)). Follow the [retrofit recipe](typescript-config.md#enabling-isolateddeclarations-on-a-library-package). Best done after splitting, since smaller files mean smaller diffs. (Packages created with `turbo gen package` already have it on.)
8. **Run `bun check`** (full suite) before declaring the package done.

For the largest current offenders see [refactor-targets.md](refactor-targets.md).
