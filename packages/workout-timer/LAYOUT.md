# packages/workout-timer layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── engine.ts, engine.test.ts         # Pure timer engine
├── engine.properties.test.ts        # fast-check: the countdown never rises, a pause holds it, any clock jump stays within the phase
├── cascade.ts, cascade.test.ts       # Round/set cascade logic
├── schemas.ts                        # arktype schemas (timer config)
├── format.ts                         # Duration formatting
├── storage.ts, storage.test.ts       # TanStack DB collections (sets, workouts) via @projects/local-store + one-time migration of workout-timer:v1
├── legacy-storage.ts                 # Reads the pre-collections workout-timer:v1 blob (v1 timers / v2 sets + workouts) for the migration
├── timer-store.ts                    # The saved-library store: useTimers/useWorkouts hooks + create/update/duplicate/delete/restore
├── names.ts                          # uniqueName / copyName for new and copied sets and workouts
├── audio.ts                          # Audio cues
├── use-timer-engine.ts               # Main React hook
├── use-wake-lock.ts                  # Screen wake lock hook
├── countdown-ring.tsx                # SVG countdown ring
├── timer-app.tsx                     # App shell (subpath-exported)
├── timer-app-agent.test.tsx          # ui-sdk agent drives the whole app (jsdom)
├── form/                             # @tanstack/react-form helpers
│   ├── field-error.tsx, form-utils.ts, name-text-field.tsx, number-field.tsx
├── list/                             # Library heading + tabs, saved cards, sets/workouts lists, empty-state
│                                     # (icon disc + title + line + optional steps, as in the other games)
├── workout/                          # Workout editor, slot rows, nested set picker; set-summary / workout-summary
│                                     # (the one-line labels on saved cards and slots)
├── set-editor/                       # Set/round editor dialog
│   ├── editor-sheet.tsx, duration-fields.tsx, validators.ts
├── styles.css                        # Tailwind @source + CSS vars (exported as ./styles.css)
└── runner/                           # Running a set or workout
    ├── runner-host.tsx, runner-view.tsx   # Host loads the saved set/workout; view runs it (mute, sequence)
    ├── active-view.tsx, complete-view.tsx # In-progress and finished screens
    └── phase-helpers.ts
```
