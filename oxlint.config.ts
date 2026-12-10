import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

import { SERVER_SAFE_MODULES } from "./scripts/server-safe-modules.ts";

// Package boundaries (no-restricted-imports). An override replaces the rule's
// options for the files it matches, so each later, narrower override repeats
// the restrictions of the broader ones it sits inside.
type Restriction = { group?: Array<string>; regex?: string; message: string };

const noApps: Restriction = {
  // The apps' workspace names, or a relative path into apps/.
  regex: "^(web|server|static|e2e|rooms-worker)(/|$)|(^|/)apps/",
  message: "Packages are shared by the apps: a package must not import from apps/.",
};

const noGameShell: Restriction = {
  group: ["@projects/game-shell", "@projects/game-shell/*"],
  message: "game-shell hosts the games: a game package must not import it back.",
};

// React, the DOM's UI kits and hooks. Import specifiers carry no extension,
// so a relative `.tsx` component is caught only through what it imports.
const uiModules = [
  "react",
  "react/*",
  "react-dom",
  "react-dom/*",
  "@projects/core-ui",
  "@projects/core-ui/*",
  "@projects/room-client",
  "@projects/room-client/*",
  "@ui-sdk/*",
  "@tanstack/react-*",
  "lucide-react",
  "**/use-*",
  "**/*.tsx",
];

const noUiInWorker: Restriction = {
  group: uiModules,
  message: "Bundled into the rooms-worker (workerd): no React, DOM or UI modules.",
};

const noUiInEngine: Restriction = {
  group: uiModules,
  message: "The engine is pure (see the package CLAUDE.md): no React, DOM or UI modules.",
};

const noUiInSdk: Restriction = {
  group: uiModules,
  message:
    "Part of @projects/spacetraders-api's server-safe ./sdk entry: no React, DOM or UI modules.",
};

// Validation in packages is arktype (precompiled, ADR 0013); zod stays in
// @projects/env (t3-env's schemas) and the root scripts.
const noZod: Restriction = {
  group: ["zod", "zod/*"],
  message: "Packages validate with arktype (ADR 0013): zod only in @projects/env.",
};

// The one-time migrations of saves written before the collections (deprecated,
// ADR 0008): only each game's storage.ts imports them, and nothing new should.
const noLegacyMigrations: Restriction = {
  group: ["@projects/local-store/legacy-key", "**/legacy-storage"],
  message:
    "A one-time migration of a pre-collections save (deprecated): new saves use createRowCollection (@projects/local-store/row-collection).",
};

// Every set of restrictions refuses the legacy migrations too; `LEGACY_MIGRATION_CALLERS`
// below are the only files that get `restrictKeepingLegacy` instead.
const restrictKeepingLegacy = (...patterns: Array<Restriction>) => ["error", { patterns }] as const;

const restrict = (...patterns: Array<Restriction>) =>
  restrictKeepingLegacy(...patterns, noLegacyMigrations);

// The current callers of the deprecated migrations: each game's store, its
// reader, and the tests that seed old saves. Add none.
const LEGACY_MIGRATION_CALLERS = [
  "packages/local-store/src/legacy-key.test.ts",
  "packages/{royalty,tic-tac-toe,workout-timer}/src/storage.ts",
  "packages/{royalty,tic-tac-toe,workout-timer}/src/legacy-storage.ts",
  "packages/{royalty,tic-tac-toe,workout-timer}/src/storage.test.ts",
  "packages/tic-tac-toe/src/use-game.test.ts",
];

// Browser storage, read and written only through @projects/local-store
// (TanStack DB collections, ADR 0008).
const storageMessage =
  "Browser storage goes through @projects/local-store (ADR 0008), not localStorage/sessionStorage directly.";

const storageGlobals = ["localStorage", "sessionStorage"].map((name) => ({
  name,
  message: storageMessage,
}));

const storageProperties = ["window", "globalThis", "self"].flatMap((object) =>
  ["localStorage", "sessionStorage"].map((property) => ({
    object,
    property,
    message: storageMessage,
  })),
);

// Base: @cloudflare/oxlint-config (nkzw + type-aware safety rules, including
// the `quality/*` rules it adopted from anti-slop).
//
// The vendored anti-slop plugin (tools/oxlint/anti-slop) stays registered
// only for rules the preset does not cover. Overlapping anti-slop rules are
// left off so nothing reports twice. See tools/oxlint/anti-slop/UPSTREAM.md.
export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    "**/routeTree.gen.ts",
    // Hey API output and the bundled OpenAPI spec (spacetraders-api).
    "packages/spacetraders-api/src/gen/**",
    "packages/spacetraders-api/spec/**",
    // `wrangler types` output (apps/rooms-worker).
    "**/worker-configuration.d.ts",
    "**/drizzle/migrations/**",
    "**/.turbo/**",
    "**/dist/**",
    "**/prototype-*/**",
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".cursor/**",
    "tools/oxlint/anti-slop/**",
  ],
  plugins: [
    "typescript",
    "unicorn",
    "oxc",
    "react",
    "react-perf",
    "jsx-a11y",
    "import",
    "promise",
    "vitest",
  ],
  jsPlugins: [
    { name: "anti-slop", specifier: "./tools/oxlint/anti-slop/index.ts" },
    { name: "anti-slop-effect", specifier: "./tools/oxlint/anti-slop/effect/index.ts" },
    // This repo's own rules (tools/oxlint/local); anti-slop stays an unmodified vendored copy.
    { name: "local", specifier: "./tools/oxlint/local/index.ts" },
  ],
  // Project policy predating the preset: keep oxlint's category defaults on.
  categories: {
    correctness: "error",
    suspicious: "error",
    perf: "error",
  },
  rules: {
    "unicorn/no-null": "off",
    "unicorn/filename-case": "off",
    "react/react-in-jsx-scope": "off",

    // Bug classes and dead code, caught on every lint run:
    // import loops, which break module init order and tree-shaking.
    "import/no-cycle": "error",
    // calls to APIs their library marks @deprecated.
    "typescript/no-deprecated": "error",
    // Apps too: no new caller of the legacy save migrations.
    "no-restricted-imports": restrict(),
    // methods in types written as properties (`fn: (x: A) => B`), which tsc
    // checks contravariantly: a method's parameters are checked both ways,
    // so a Room kind's reducer for one state passed for another.
    "typescript/method-signature-style": ["error", "property"],
    // a switch over a union that misses a member, even behind a `default:`:
    // the preset counts `default:` as exhaustive, so a new event, intent or
    // rejection reason fell into it unnoticed (Royalty redaction passed an
    // unknown event through unredacted). A switch that handles every member
    // may still end in `default:` with the value as `never` (engine.ts), which
    // consistent-return needs; a switch over a plain string needs a default.
    "typescript/switch-exhaustiveness-check": [
      "error",
      {
        allowDefaultCaseForExhaustiveSwitch: true,
        considerDefaultExhaustiveForUnions: false,
        requireDefaultForNonUnion: true,
      },
    ],
    // conditions the types prove always true or false: dead branches.
    "typescript/no-unnecessary-condition": "error",
    // `||` that also swallows 0 and false. Strings are exempt: `||` on a
    // string falls back on "" too, which every such use here relies on.
    "typescript/prefer-nullish-coalescing": ["error", { ignorePrimitives: { string: true } }],
    // `a && a.b` chains that `a?.b` says in one step.
    "typescript/prefer-optional-chain": "error",
    // House style (.claude/skills/house-style/SKILL.md), as lint:
    // object shapes as `type`, never `interface` (declaration merging aside).
    "typescript/consistent-type-definitions": ["error", "type"],
    // no barrel files: import each module by its own path (package entry
    // points are exempt below).
    "oxc/no-barrel-file": ["error", { threshold: 0 }],
    // browser storage goes through @projects/local-store (ADR 0008).
    "no-restricted-globals": ["error", ...storageGlobals],
    "no-restricted-properties": ["error", ...storageProperties],
    // functions with too many paths to follow: a split candidate, not a gate.
    complexity: ["warn", { max: 20 }],

    // House style's file-size rule (.claude/skills/house-style/SKILL.md).
    // A warning, not an error: it flags a split candidate, and `bun lint`
    // doesn't pass --deny-warnings. Cohesive modules are exempt below.
    "max-lines": ["warn", { max: 400, skipBlankLines: true, skipComments: true }],

    // A <label> wrapping core-ui's Switch names it (the ui-sdk switch pattern).
    "jsx-a11y/label-has-associated-control": ["error", { controlComponents: ["Switch"] }],

    // Preset rules adjusted for this repo:
    // - arktype's documented narrowing is `result instanceof type.errors`, and
    //   anti-slop/no-runtime-typeof steers runtime checks toward `instanceof`.
    "@nkzw/no-instanceof": "off",
    // Packages have no logger dependency; warn/error are the reporting
    // channel there. Plain `console.log` stays banned outside scripts.
    "no-console": ["error", { allow: ["warn", "error"] }],
    // Global stylesheets are side-effect imports by design, and so is the
    // rooms-worker's arktype config, which must run before arktype loads.
    "import/no-unassigned-import": ["error", { allow: ["**/*.css", "./arktype-config"] }],

    // anti-slop rules with no equivalent in the preset.
    "anti-slop/no-module-mocking": "error",
    "anti-slop/no-runtime-typeof": "error",
    "anti-slop/no-shape-in-symbol-names": "error",
    "anti-slop/no-unknown-parameters": "error",
    "anti-slop/require-readable-spacing": "error",
    "anti-slop/require-safety-comment-for-type-assertion": "error",
    "anti-slop-effect/no-manual-effect-error-tag": "error",
    "anti-slop-effect/no-manual-tag-comparison": "error",
    "anti-slop-effect/no-manual-tagged-construction": "error",
    "anti-slop-effect/no-service-constructor-imports": "error",
    "anti-slop-effect/prefer-effect-match": "error",

    // Every disable comment says why (` -- <reason>`); unused ones fail through the CLI's
    // --report-unused-disable-directives-severity=error (root `oxlint` script).
    "local/require-disable-reason": "error",
    // better-auth mutations go through packages/api's session wrappers, so Set-Cookie reaches
    // the browser (dropped three times: #178, #199, #217).
    "local/auth-mutation-through-wrapper": "error",
  },
  overrides: [
    {
      // Unit and integration tests (vitest, bun:test). A flake is fixed by awaiting what the
      // test waits on, not by a longer timeout or a sleep (#139, #317, #357). The e2e suite is
      // Playwright's: its pacing (pr-media recordings, whole bot games) is out of these rules.
      files: ["**/*.test.{ts,tsx}", "apps/*/test/**", "apps/server/test-bun/**"],
      rules: {
        "local/no-test-timeout-override": "error",
        "local/no-test-sleep": "error",
        "local/no-get-by-truthiness": "error",
        // A Testing Library getBy*/findBy* query throws when nothing matches, so a bare one is an
        // assertion (local/no-get-by-truthiness rewrites `expect(getBy…()).toBeTruthy()` to it).
        "vitest/expect-expect": [
          "error",
          {
            assertFunctionNames: [
              "expect",
              "expectTypeOf",
              "assert",
              "assertType",
              "getBy*",
              "getAllBy*",
              "findBy*",
              "findAllBy*",
              "**.getBy*",
              "**.getAllBy*",
              "**.findBy*",
              "**.findAllBy*",
            ],
          },
        ],
      },
    },
    // Package boundaries, broadest first (see `restrict` above).
    {
      files: ["packages/**"],
      rules: { "no-restricted-imports": restrict(noApps, noZod) },
    },
    {
      files: ["packages/env/**"],
      rules: { "no-restricted-imports": restrict(noApps) },
    },
    {
      files: [
        "packages/royalty/**",
        "packages/tic-tac-toe/**",
        "packages/idle-rpg/**",
        "packages/workout-timer/**",
      ],
      rules: { "no-restricted-imports": restrict(noApps, noZod, noGameShell) },
    },
    {
      // Bundled into the rooms-worker, with everything they import. The list
      // is checked to hold every module its modules import (server-safe-modules.ts).
      files: [...SERVER_SAFE_MODULES.worker],
      rules: { "no-restricted-imports": restrict(noApps, noZod, noGameShell, noUiInWorker) },
    },
    {
      files: [...SERVER_SAFE_MODULES.engine],
      rules: { "no-restricted-imports": restrict(noApps, noZod, noGameShell, noUiInEngine) },
    },
    {
      files: [...SERVER_SAFE_MODULES.sdk],
      rules: { "no-restricted-imports": restrict(noApps, noZod, noGameShell, noUiInSdk) },
    },
    {
      // The legacy migrations' current callers (see LEGACY_MIGRATION_CALLERS). The
      // games' boundary is repeated, since an override replaces the rule's options.
      files: LEGACY_MIGRATION_CALLERS,
      rules: {
        "no-restricted-imports": restrictKeepingLegacy(noApps, noZod, noGameShell),
        "typescript/no-deprecated": "off",
      },
    },
    {
      files: ["**/*.test.{ts,tsx}", "**/*.spec.{ts,tsx}", "**/test/**", "**/test-bun/**"],
      rules: {
        "no-console": "off",
        // `@effect/vitest` registers Effect-returning tests via `it.effect`.
        "vitest/no-standalone-expect": ["error", { additionalTestBlockFunctions: ["it.effect"] }],
      },
    },
    {
      // max-lines exemptions: cohesion beats size (house-style skill). Each
      // entry is one concern whose contents would all move together.
      files: [
        // Tests: one behaviour per case; long suites are data, not tangles.
        "**/*.test.{ts,tsx}",
        "**/*.spec.{ts,tsx}",
        // Pure card-game engine: ~30 small related functions, no I/O.
        "packages/royalty/src/engine.ts",
        // One Room actor class: attach/submit/detach plus its private helpers.
        "packages/room-server/src/room-actor.ts",
      ],
      rules: { "max-lines": "off" },
    },
    {
      files: ["apps/e2e/**"],
      rules: { "no-await-in-loop": "off" },
    },
    {
      // Raw browser storage: local-store itself, and tests and e2e specs,
      // which seed and read back the saved bytes the stores are tested against.
      files: [
        "packages/local-store/**",
        "**/*.test.{ts,tsx}",
        "**/*.spec.{ts,tsx}",
        "apps/e2e/**",
        "packages/config/vitest-setup*.ts",
      ],
      rules: { "no-restricted-globals": "off", "no-restricted-properties": "off" },
    },
    {
      // Raw browser storage, allowed with a reason. Neither is a game save:
      // - the guest's Room credential (room-client), one string read before
      //   any store exists, on pages without local-store;
      // - static's "offline notice shown" flag, an app-shell bit outside the
      //   packages' stores.
      files: [
        "packages/room-client/src/room-endpoint.ts",
        "apps/static/src/components/pwa-update.tsx",
      ],
      rules: { "no-restricted-globals": "off", "no-restricted-properties": "off" },
    },
    {
      // Package entry points: every top-level src file is a subpath export
      // (bun check:exports), and an entry may gather its subpath's modules.
      files: ["packages/*/src/*.{ts,tsx}"],
      rules: { "oxc/no-barrel-file": "off" },
    },
    {
      // CLIs print to stdout.
      files: ["scripts/**", "**/scripts/**", "**/load-test/**", "turbo/generators/**"],
      rules: { "no-console": "off" },
    },
    {
      // Drizzle's client takes each schema module as a namespace object.
      files: [
        "packages/db/src/index.ts",
        "packages/auth/src/index.ts",
        "packages/room-server/src/types.ts",
        "packages/room-server/src/_test-utils.ts",
      ],
      rules: { "import/no-namespace": "off" },
    },
    {
      // Tool configs are outside every TS project, so tsrs resolves their
      // imports as the `error` type and reports every call on them as unsafe.
      // (A package's tests are in one: its src/tsconfig.json.)
      files: ["**/{vitest,tsdown}.config.ts"],
      rules: { "typescript/no-unsafe-call": "off" },
    },
  ],
});
