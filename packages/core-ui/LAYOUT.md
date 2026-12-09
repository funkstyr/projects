# packages/core-ui layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── button.tsx, input.tsx, textarea.tsx, password-input.tsx, number-input.tsx,
│   field.tsx, select.tsx, dialog.tsx, alert-dialog.tsx, menu.tsx, tabs.tsx,
│   segmented-control.tsx, toggle.tsx, progress.tsx, meter.tsx,
│   listbox.tsx, collapsible.tsx, sheet.tsx, switch.tsx, badge.tsx,
│   theme-toggle.tsx, toaster.tsx, toast.ts                  # ui-sdk wrappers
├── idle-toaster.tsx      # IdleToaster: the Toaster, loaded once the browser is idle or at the first toast (what AppShell mounts)
├── choice-control.tsx    # ChoiceControl<T>: a SegmentedControl over typed options
├── game-header.tsx       # GameHeader, GameAction, GameToggle, SiteNavProvider: a game page's header and its Game actions (⋯), a stand-in until loaded
├── game-actions.tsx      # GameActionsPopup: the ⋯ menu / phone sheet and their items, loaded lazily by game-header (unexported)
├── game-action-items.ts  # GameActionItemsContext: how the loaded popup draws GameAction / GameToggle (unexported)
├── lazy-popup.ts         # lazyModule, useLazyPopup, useFocusOnMount, PopupOpener: a popup whose code loads on idle or first use behind a stand-in trigger
├── when-idle.ts          # whenIdle: run once the browser is idle (requestIdleCallback, a short timeout without it)
├── card.tsx, skeleton.tsx, confetti.tsx, theme-provider.tsx  # presentational / theming
├── theme-color.ts        # syncThemeColor: one theme-color tag on the active --background, following the app's theme (run by ThemeProvider)
├── button-variants.ts, input-variants.ts  # shared class strings (also for link-styled buttons)
├── ui-agent.ts           # ui-sdk agent bridge: startUiAgent(), createAgent
├── ui-agent-when-idle.ts # startUiAgentWhenIdle: imports and starts the bridge once the browser is idle (what AppShell runs)
├── use-is-client.ts, use-media-query.ts, utils.ts
├── _idle-callbacks.ts    # stubIdleCallbacks: a test's requestIdleCallback, run when the test says the browser is idle (test-only)
├── use-delayed-action.ts # Run an action once after a delay; re-arms when the action changes (bot pacing)
├── view-transition.ts    # withViewTransition, viewTransitionName, routeViewTransition (View Transitions helper)
├── fonts/                # Satoshi-Variable.woff2, self-hosted (copied to dist/ by tsdown)
└── styles.css            # Tailwind layer + CSS vars (exported as ./styles.css)
```
