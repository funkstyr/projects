# packages/api layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── index.ts                  # Public exports (+ .test.ts)
├── context.ts                # oRPC context (auth, db, request, …)
├── routers/
│   ├── index.ts              # Root router composition
│   ├── account.ts            # Per-feature routers
│   └── room.ts               # Rooms: create, list, leave
└── lib/
    ├── validate-username.ts  # + .test.ts
    ├── parse-user-agent.ts   # + .test.ts
    ├── change-password.ts    # + .test.ts — account.changePassword's logic, better-auth call injected
    ├── update-profile.ts     # + .test.ts — account.updateProfile's logic, better-auth call injected
    ├── revoke-sessions.ts    # + .test.ts — account.revokeSession / revokeOtherSessions' logic, better-auth calls injected
    ├── delete-account.ts     # + .test.ts — account.deleteAccount's logic, better-auth call injected
    ├── forward-set-cookies.ts # + .test.ts — better-auth Set-Cookie → oRPC response
    └── membership-cap.ts     # + .test.ts — room.create's in-transaction Membership recount (assertWithinCap, refusingCapTaken)
```
