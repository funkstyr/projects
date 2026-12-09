# packages/spacetraders-api layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
├── package.json
├── tsconfig.json
├── tsdown.config.ts
├── vitest.config.ts
├── openapi-ts.config.ts      # Hey API config: typescript, valibot, sdk (response validator), client-fetch (throwOnError), @tanstack/react-query
├── scripts/
│   └── update-spec.ts        # downloads SpaceTradersAPI/api-docs at a pinned commit and bundles it with redocly
├── spec/
│   └── spacetraders.json     # the bundled spec: one file, no external $refs (committed)
└── src/
    ├── tsconfig.json         # src/ with its tests (@projects/config/tsconfig.src.json)
    ├── sdk.ts                # `./sdk` entry: generated SDK + types + configure/error helpers (server-safe, no React)
    ├── query.ts              # `./query` entry: everything in `./sdk` plus the TanStack Query helpers and isSpaceTradersQueryKey
    ├── lib/
    │   ├── configure.ts      # configureSpaceTraders (onUnauthorized), SpaceTradersApiError, apiErrorMessage/apiErrorCode/apiErrorStatus, isSpaceTradersQueryKey
    │   ├── error-body.ts     # isErrorBody / isErrorText: arktype guards of a failed call's body; the only module touching the Types, in its own build chunk (ADR 0013)
    │   ├── response-error.ts # SpaceTradersResponseError / responseErrorOf: a 2xx body the spec refuses, named by its first issue's path
    │   └── rate-limit.ts     # token-bucket fetch with 429 retries
    ├── gen.test.ts           # smoke test: the generated names we rely on exist
    └── gen/                  # generated, committed, never hand-edited (*.gen.ts)
```
