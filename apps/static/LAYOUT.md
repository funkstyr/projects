# apps/static layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── main.tsx                # Vite entry
├── routeTree.gen.ts        # GENERATED — do not edit
├── index.css               # Tailwind entry: imports each package's styles.css
├── routes/                 # Thin file routes around @projects/game-shell pages; __root wires AppShell + NavHeader
└── components/             # PWA update prompt, room-backend.ts (guest RoomBackend or undefined), query-provider.tsx (QueryProvider)
```
