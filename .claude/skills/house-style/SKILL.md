---
name: house-style
description: Code conventions for projects — duck/feature layout, file-size limits, blank-line groups, strict TypeScript, fast tests. Use when writing or refactoring code in this repo, splitting large files, planning a package refactor, or whenever code structure decisions come up.
---

# projects house style

The repo enforces formatting, lint, and types automatically — see [automation](#automation). This skill documents what mechanical tools **don't** check: structure, sizing, test discipline.

When refactoring a package, work it end-to-end with [the refactor checklist](references/refactor-checklist.md).

## Structure: duck / feature, no barrels

**Co-locate by feature**, not by type. A feature directory contains its components, hooks, and utils side by side:

```
royalty/src/
├── card/
│   ├── card-button.tsx
│   ├── card-grid.tsx
│   ├── card-labels.ts        # handLabel, rankLabel, isRedSuit
│   └── use-card-selection.ts
├── seat/
│   ├── human-seat.tsx
│   ├── opponent-seat.tsx
│   └── seat-utils.ts
├── tribute/
│   ├── tribute-panel.tsx
│   ├── return-selector.tsx
│   └── ask-history.tsx
├── engine.ts                 # pure domain — keep cohesive even if long
├── bot.ts
├── storage.ts
├── use-game.ts
└── royalty-app.tsx           # composition root
```

**No `index.ts` barrel files.** Every import goes to the exact file that defines the symbol. Barrels defeat tree-shaking and force bundlers to walk dependency graphs they shouldn't have to. Import `@projects/core-ui/button`, not `@projects/core-ui`. Lint enforces it (`oxc/no-barrel-file`); a package's top-level `src` files are its subpath entry points and are exempt.

**One concern per file.** A `.tsx` file may contain one main component plus tightly-coupled sub-components. It should not also export hooks or generic utils — those move to their own file.

### File-size guidance

| Size          | Action                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------- |
| ≤ 200 lines   | Fine as-is                                                                                      |
| 200–400 lines | Acceptable if one concern (pure domain module, single complex component tree). Otherwise split. |
| > 400 lines   | Split, unless it's a single cohesive algorithm (e.g. `engine.ts`).                              |

**Cohesion beats size.** A 629-line game engine with 30 small pure functions is fine; a 400-line component file that mixes 5 sub-components, 3 hooks, and 6 utils is not. The rule isn't line count — it's "if I rename this file, do all its contents move together?"

**Enforced by oxlint.** `max-lines` (in `oxlint.config.ts`) warns on any file over 400 lines, not counting blank lines and comments. It's a warning, not an error: `bun lint` runs without `--deny-warnings`, so it flags a split candidate without failing `bun check`. Treat a new warning as "split it, or argue it's cohesive" — don't leave it standing.

**Ratcheted in the gate.** `bun lint:ratchet` (`scripts/lint-report.ts`, rules in `scripts/lint-ratchet.ts`; in the Stop hook, `bun check` and CI) fails when a changed file (uncommitted edits included) newly crosses `max-lines`, or a function newly crosses `complexity` (20), compared with the same file on the merge base with `origin/main`, and when a file or function already over grows. Staying over at the same size, or shrinking, passes.

Nothing is exempt: the files allowed past 400 lines each have a hard ceiling, an error at their size, in `scripts/max-lines-ceilings.ts` (test files by glob, plus named cohesive modules such as `packages/royalty/src/engine.ts` and `packages/room-server/src/room-actor.ts`). Its test holds each source file's ceiling at its current size, so a ceiling comes down as the file shrinks. To let another file past 400, add it there with a one-line comment saying why it's one concern, at its current size; the file rates high risk. Don't use inline `oxlint-disable` comments for this rule — the list is the single place a reviewer checks.

## Style: blank-line groups

Separate logical groups within a file with a single blank line. Read top-to-bottom, each chunk is a "paragraph":

```ts
const BOT_PASS_MS = 250;
const BOT_PLAY_MS = 500;

export type Seat = 0 | 1 | 2 | 3;
export type Card = { rank: Rank; suit: Suit };

export function compareCards(a: Card, b: Card): number {
  const r = rankIndex(a.rank) - rankIndex(b.rank);
  if (r !== 0) return r;
  return suitIndex(a.suit) - suitIndex(b.suit);
}
```

Import grouping is handled by oxfmt (`.oxfmtrc.json`): side-effects → react → external → workspace → internal → relative. Don't hand-edit import order.

### Inside function bodies

Each blank-separated chunk is one "phase" — a small group of statements that together extract / compute / guard one concept. Phase boundaries get a blank line; statements that together resolve one concept stay packed.

**Default to a blank line between top-level statements; pack only the explicit exceptions below.** When in doubt, add the blank — the formatter / reviewers will push you that direction, so writing it that way first saves a round-trip.

Rules:

- **A `const` and the guard that immediately validates it stay together** (no blank between them).
- **Consecutive guard returns of the same flavor stay packed** (multiple precondition checks on the same scope read as one group).
- **Parallel facts of the same shape stay packed** — two `next*Streak` lines that compute the same kind of value for sibling cases, or a destructure + a one-line derivation off it. If you can't honestly call them "the same fact restated for a sibling case," put a blank above the second one.
- **A new `const`/`let` that begins a different computation gets a blank line above it.** This applies to **every `useState` / `useMemo` / `useCallback` call too** — each hook is its own statement and starts its own phase. Don't bundle three `useCallback`s together because they're "all action handlers"; give each its own blank above.
- **After a multi-line statement** (object/array literal `const x = { ... };`, multi-line function call, block-bodied `if`/`for`/`try`), **insert a blank line before the next statement** unless that next statement is a closing `return` of the immediate result.
- **Blank line before the function's final `return`** when meaningful setup precedes it; trivial one- or two-line bodies don't need it.
- **`try { } catch { }` blocks get a blank line above and below** when surrounding code exists.
- **Inside `for` / `while` bodies**: a guard + the `const` it validates stay packed; a side effect on the accumulator (`array.push`, `map.set`) on the following line gets a blank above it.

Example (`onPlay` reducer body) — phases: initial guard → seat extract + preconditions → hand classification → state transition → emit:

```ts
setState((s) => {
  if (s.session === null) return s;

  const seat = s.session.humanSeat;
  if (seat === null) return s;
  if (s.session.tribute !== null) return s;
  if (gameIsOver(s.session.game)) return s;
  if (s.session.game.turn !== seat) return s;

  const hand = classifyHand(cards);
  if (hand === null) return s;

  const next = applyPlay(s.session.game, seat, { kind: "play", hand });
  if (next === s.session.game) return s;

  return { ...s, session: { ...s.session, game: next } };
});
```

Example (`recordGameOver`) — phases: extract title → compute session counts → compute streaks → return:

```ts
const title = titles[humanSeat];

const nextSessionCounts: RoleCounts = {
  /* ... */
};

const nextKingStreak = title === "king" ? lifetime.currentKingStreak + 1 : 0;
const nextJokerStreak = title === "joker" ? lifetime.currentJokerStreak + 1 : 0;

return {
  /* ... */
};
```

`nextKingStreak` and `nextJokerStreak` are parallel facts about the same thing — no blank between them. But `nextSessionCounts` is a different concern, so it gets its own group.

### Inside JSX

**Default: distinct JSX siblings get a blank line between them — including a pair of buttons, a pair of tabs, two compound-component slots like `<DropdownMenuTrigger>` + `<DropdownMenuContent>`, or two semantically different `<div>` sections of a layout.** Treat siblings as statements: each is its own "phase" of the UI.

Pack siblings only when one of these explicit exceptions applies:

- **Repeated identical siblings produced by `.map()`** — they're an algorithmic list, not hand-curated UI.
- **List-shaped same-tag siblings** of a collection container (e.g. consecutive `<DropdownMenuItem>` rows inside `<DropdownMenuContent>`, or a small hand-written cluster of `<option>` rows). The container's role is "render N items"; they read as data, not as distinct sections.
- **Label + value / icon + text** that visually compose one line (`<PlusIcon /> Add set`, `<Label>` immediately followed by its `<Input>`).
- A **single trailing child** of an element — there's no sibling to separate from.

```tsx
<header className="flex items-center justify-between">
  <span className="text-sm font-medium">
    Pick {returnsRemaining} card{returnsRemaining === 1 ? "" : "s"} to return
  </span>

  <Button type="button" size="sm" disabled={!canSubmit} onClick={submit}>
    Return ({selected.length}/{returnsRemaining})
  </Button>
</header>

<div className="flex flex-wrap gap-1">
  {hand.map((c) => (
    <CardButton key={cardKey(c)} card={c} selected={...} onClick={toggleCard} />
  ))}
</div>
```

The two `<header>` children are a label and an action — distinct concerns, blank between them. `<CardButton>` siblings produced by `.map()` are repeated identical elements — packed.

Two tabs are still distinct siblings, even though they share a component type:

```tsx
<div role="tablist" className="flex border-b">
  <TabButton selected={kind === "workout"} onClick={goWorkouts}>
    Workouts
  </TabButton>

  <TabButton selected={kind === "set"} onClick={goSets}>
    Sets
  </TabButton>
</div>
```

But consecutive `<DropdownMenuItem>` rows inside a menu are list-shaped same-tag siblings and stay packed:

```tsx
<DropdownMenuContent align="end">
  <DropdownMenuItem onClick={handleEdit}>Edit</DropdownMenuItem>
  <DropdownMenuItem onClick={handleDuplicate}>Duplicate</DropdownMenuItem>
  <DropdownMenuItem variant="destructive" onClick={handleDelete}>
    Delete
  </DropdownMenuItem>
</DropdownMenuContent>
```

When a `.map()` callback computes locals before returning JSX, put a blank line before the `return`, and a blank line between major JSX sub-sections inside the returned element (same rule as function bodies; JSX siblings are statements with markup).

## TypeScript

Base config is `packages/config/tsconfig.base.json`, with every strict flag on (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, …). Workspaces extend a preset, never the base, and restate nothing.

Read [references/typescript-config.md](references/typescript-config.md) when you create or change a `tsconfig.json`, pick a preset, or turn `isolatedDeclarations` on or off (the retrofit recipe, and which schema-builder packages keep it off).

### Conventions

- **No enums, no namespaces.** `erasableSyntaxOnly` forbids them. Use string-literal union types: `type Title = "king" | "queen" | "third" | "joker"`.
- **`readonly` for collections returned from pure functions.** `readonly Card[]` and `ReadonlySet<Seat>` are already pervasive in `engine.ts` — match that.
- **Branded primitives over loose strings/numbers** when the value has invariants (a seat is `0 | 1 | 2 | 3`, not `number`).
- **`type` over `interface`** unless you need declaration merging (lint: `typescript/consistent-type-definitions`; an augmentation such as `Window` or TanStack Router's `Register` disables it on its line with that reason).
- **No `any`.** Reach for `unknown` and narrow, or fix the type at the boundary.
- **Browser storage goes through `@projects/local-store`** (ADR 0008): collections, or `browserStorage()` for a single key. Lint refuses raw `localStorage` / `sessionStorage` (`no-restricted-globals`, `no-restricted-properties`) outside local-store, tests and e2e, and an allowlist in `oxlint.config.ts` that gives each entry's reason.
- **Validation in packages is arktype**, precompiled (ADR 0013). zod is allowed only in `@projects/env` and the root `scripts/`; a zod import elsewhere in `packages/` is a lint error (`no-restricted-imports`).
- **Trust internal code.** Validate at system boundaries (HTTP handlers, DB rows, user input via arktype). Don't re-validate values that already passed the type-checker.

## Tests

**Fast, focused, non-DOM-first.** Vitest runs whatever you give it; the trade-off is yours.

- **Don't test what TypeScript or oxlint already enforces.** No "rejects invalid input shape" tests when the type signature already rejects it. No "calls function" tests that just restate the implementation.
- **Prefer pure-function tests over component tests.** `engine.test.ts` (1315 lines, no React) is the right shape — drives most of the codebase's behavior coverage cheaply. Component tests are for genuine interaction wiring, not logic.
- **One behavior per test name.** `"king receives a card when ask hits"`, not `"works correctly"`.
- **Reach for `vitest-playwright` only when the test genuinely needs a real browser.** A DOM render to assert a className is the wrong tool — extract the logic and test it directly.
- **Fix a flake by waiting for the thing, not for time.** No raised timeouts (`test(name, fn, 30_000)`, `{ timeout }`, `vi.setConfig`, `setDefaultTimeout`) and no sleeps (a promise a timer resolves, `Bun.sleep`): await the work, poll a condition (`vi.waitFor`, `expect.poll`), or drive a fake clock. Lint enforces both in unit and integration tests (`local/no-test-timeout-override`, `local/no-test-sleep`); a zero-delay `setTimeout` (one event-loop yield) is allowed. Work that really is slow (a property test's runs, a spawned server) disables the line with that reason.
- **A `getBy*` / `findBy*` query is the assertion.** It throws when nothing matches, so `expect(screen.getByText("Saved")).toBeTruthy()` can't fail: write `screen.getByText("Saved");` (lint: `local/no-get-by-truthiness`, which autofixes; `vitest/expect-expect` counts the bare query). Check absence with `queryBy*` and `.toBeNull()`.
- **Avoid mocks of internal collaborators.** If you need to mock something inside the same package to make a test pass, the seam is probably wrong.

See `packages/royalty/src/engine.test.ts` for the target shape: data in, behavior out, no fixtures, no setup.

Every vitest workspace has a `coverage` script; `bun run coverage` (CI) fails a package under 60% (or under its baseline if already there), and a changed `src/` file under 60% lines. Read [references/coverage.md](references/coverage.md) when coverage fails, when you add a workspace, or before `coverage:update` or an `exempt` entry.

## New packages and exports

Use the generators, never hand-written boilerplate: `bun turbo gen package` for a package, `bun turbo gen export` for a new top-level `src/` file's `exports` entry (`bun check:exports` fails when they disagree). Read [references/new-package.md](references/new-package.md) when you create a package or add an export.

## Automation

A Stop hook (`.claude/hooks/stop-fix-and-check.sh`, wired in the shared `.claude/settings.json`) runs **automatically** when the assistant finishes a turn, in the tree the session works in (a `work-issue` worktree included): `bun fix`, then lint, format, types, tests, react-doctor, knip and sherif. Any failure exits 2 and hands every error back, so the assistant fixes them before stopping. Root `CLAUDE.md` ("When you finish a turn") is the authority on what it runs.

Run any check yourself mid-task whenever it gives faster feedback: `bun check-types`, one package's tests, `bunx oxlint <file>`. The hook doesn't run the `check:*` scripts, the build or `db:check`, so before declaring a task done, run:

```sh
bun check
```

**Fix pre-existing issues you surface, don't just dodge them.** If `bun check` (or any other check you run) turns up a format, lint, or type problem that you didn't introduce, fix it in the same branch — typically as a small `chore:` commit alongside your work. The bar is "the branch leaves the tree clean," not "no worse than I found it." Exceptions: deep refactors of unrelated code, or a real bug rather than a hygiene issue — flag those to the user instead of silently rewriting them.

`lefthook` separately runs `oxlint --fix` and `oxfmt --write` on staged files at pre-commit, so commits are always formatted.
