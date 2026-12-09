# packages/workout-timer

Interval timer: pure engine + React UI + audio cues + persistence + wake-lock. Consumed by `apps/web` and `apps/static` via subpath exports.

## Layout

The file tree, with a line on each file, is in [LAYOUT.md](LAYOUT.md).

## Subpath exports

`./engine`, `./cascade`, `./schemas`, `./format`, `./storage`, `./audio`, `./countdown-ring`, `./timer-app`, `./timer-store`, `./use-timer-engine`, `./use-wake-lock`, `./styles.css`.

## Commands

| Command                                            | Purpose                            |
| -------------------------------------------------- | ---------------------------------- |
| `bun --filter @projects/workout-timer dev`         | tsdown --watch                     |
| `bun --filter @projects/workout-timer build`       | tsdown                             |
| `bun --filter @projects/workout-timer test`        | vitest run                         |
| `bun --filter @projects/workout-timer check-types` | tsc --build && tsc --noEmit -p src |

## Conventions

- **Engine is pure** — same rule as the other game packages. Tests run without jsdom.
- **Schemas use arktype** (`schemas.ts`) — single source of truth for timer config validation.
- Drag-and-drop reordering uses `@dnd-kit/*`. Each slot's actions menu (Move up / Move down / Remove) does the same without dragging, for keyboard users and agents.
- **Controls are ui-sdk** (`core-ui` wrappers: `button`, `dialog`, `tabs`, `menu`, `number-input`, `toggle`, `progress`), so the agent bridge can operate every screen. Keep names unique: duration fields are "Active Minutes" etc. via an `sr-only` prefix. The countdown ring and total line are `Progress` parts: their `aria-label` carries the phase and round, their value the time. The drag handle is the one plain `<button>`.
- **Saves follow ADR 0008** via `@projects/local-store`: `workout-timer:sets` and `workout-timer:workouts`, one row per saved set/workout, checked against `savedSetSchema` / `savedWorkoutSchema` on load (a bad row is dropped, the rest kept). On first load `createTimerStore` moves the old `workout-timer:v1` blob (v1 timers or v2 sets + workouts, each entry validated alone) in and removes it. Change saved data only through `timer-store.ts`.
- Forms use `@tanstack/react-form` + helpers in `src/form/`. `NumberField` takes an optional `description` (a `FieldDescription` hint read with the input).
- Colours come from core-ui tokens. The phase colours in `styles.css` are the exception: rest is `--primary`; prep and active stay green and red, at 3:1 or better for the large phase label and the ring. Icon-only runner controls get a visible caption under them (`aria-hidden`; the button keeps its name).
- `react`, `react-dom`, `tailwindcss`, `lucide-react` are peerDependencies.
- Audio + wake-lock are browser-only — guard with feature detection, never assume availability.
