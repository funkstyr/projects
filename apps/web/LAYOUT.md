# apps/web layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── router.tsx              # TanStack Router setup
├── routeTree.gen.ts        # GENERATED — do not edit (TanStack Router plugin)
├── index.css               # Tailwind entry: imports each package's styles.css
├── routes/                 # File-based routes (e.g. dashboard.tsx, royalty.tsx)
├── components/             # App-level components (user-menu, sign-in-form, chat, rooms/room-endpoint.ts…)
├── middleware/             # auth.ts: route middleware; auth-server-url.ts: where SSR reaches apps/server
├── lib/auth-client.ts      # better-auth client
├── test-setup.ts           # Vitest setup (after the preset's): cleanup, then the auth client's store cleanups (#297)
├── utils/orpc.ts           # oRPC client wiring; the QueryCache error toast skips silent queries
├── utils/silent-query.ts   # isSilentQuery (`meta.silent`: SpaceTraders /my/* queries show their own errors), unlessSilent(onError)
└── functions/get-user.ts   # Server functions
server/
├── main.ts                 # Production server (the container's CMD): Bun serves its default { port, fetch }
└── static-first.ts         # staticFirst: dist/client files (hashed /assets/ cached for good), else the SSR handler
```
