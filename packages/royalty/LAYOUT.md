# packages/royalty layout

One line per file and folder. `bun check:claude-md` fails when this and the files disagree: add a line for a new file, and drop the line of one you delete.

```
src/
├── tsconfig.json   # src/ with its tests, for the linter, editors and check-types' second pass (@projects/config/tsconfig.src.json)
├── _ids-test-utils.ts   # uid / iid / slugOf / pos: branded ids for tests, so none casts
├── engine.ts, engine.test.ts             # Pure game engine
├── scoring.ts, scoring.test.ts           # Pure scoring
├── bot.ts                                # AI opponent
├── use-game.ts, use-game.test.ts         # React hook bridging engine ↔ UI: state, human moves, wiring
├── use-game-helpers.ts                   # HookState, PassEvent, new sessions
├── bot-pacing.ts                         # Pure: nextBotStep(session) → { delay, advance }: bot moves, scoring (Watch; a Player's Next game), closing tribute
├── session-moves.ts                      # Pure: restartSession, endSession
├── storage.ts, storage.test.ts           # Persistence: TanStack DB collections (lifetime, Session in progress) via @projects/local-store
├── session-codec.ts                      # Session ↔ stored JSON (Set ↔ array) + arktype Session schema
├── legacy-storage.ts                     # Reads the pre-collections royalty:v1 blob for the one-time migration
├── lifetime.ts                           # LifetimeBlob, RoleCounts and their empty values (storage and legacy-storage both read them)
├── royalty-app.tsx, royalty-watch.tsx    # App shells (subpath-exported)
├── table-layout.tsx                      # TableFrame (page padding + the @container) and TableLayout (strip, Table, dock, aside) for solo, Rooms and Watch; TableStrip (three Seats beside yours, four for a Spectator):
│                                         #   below 640px of game area the dock (hand, Pass/Play) is pinned to the bottom; `landscape-phone:` (styles.css) splits it in two
├── royalty-header.tsx                    # RoyaltyHeader: core-ui's GameHeader with Rules first in the Game actions (solo adds Restart, End session)
├── royalty-room.tsx                      # Multiplayer shell: renders a server Table, seat/lobby controls, your hand or the tribute panel; `chat` (lines + panel) goes under the play log wide, in the Log/Chat sheet on a phone
├── use-royalty-socket.ts                 # Room socket hook (on `@projects/room-client`): latest Table + claim/release/start/play/pass/ask/giveBack/closeRoom/playAgain, `send` and extras for the Room's chat
├── table-fill.tsx                        # Open games: four seat icons shaded per human Player + "N waiting"
├── room/seat-controls.tsx                # Take a seat / join or leave the queue / deal the first Game (Leave seat is in the Game actions)
├── room/room-header.tsx                  # RoomHeader: Game N + connection; Game actions: Rules, the host's Close Room (confirmed), a seated Player's Leave seat
├── room/room-tribute.ts                  # roomTributeView: a Room Table's tribute as the tribute panel draws it
├── room/room-results.tsx                 # A Room's results sheet: open while the Game stands decided, countdown to the next deal, closed by the deal or early
├── room/results-view.ts                  # Pure: nextDealExpected (a Player seated or queued, so the Room deals again)
├── results/                              # End of a Game: results.ts (pure: places in order, next-Tribute line, celebration, countdown),
│                                         #   results-sheet (the Sheet: places, line, King confetti / Queen sparkle), next-deal-countdown,
│                                         #   solo-results (Next game; closed, Next game + Results on the Table)
├── room/close-room-dialog.tsx            # The host's Close Room confirmation; room/closed-room.tsx: the session summary after, with the host's Play again or Join the next game
├── seat-occupancy.ts                     # Pure Seats + queue (cap 8) + Rotation: claimSeat, releaseSeat, seatAtDeal, protectedGames
├── engine.properties.test.ts             # fast-check: whole Games (bots, random players, garbage input): every accepted move legal, turns owned, the deck whole, Tricks led by their winner
├── play-log.tsx, session-summary-sheet.tsx,
│   top-hand.tsx, rules-modal.tsx         # Rules: a Sheet below 640px, a Dialog wider; the session summary: a Sheet
├── royalty-agent.test.tsx                # ui-sdk agent plays a turn, reads the table
├── _test-utils.ts                        # seedMathRandom: seeded deals, so tests (and coverage) match every run
├── styles.css                            # Tailwind @source for the package (exported as ./styles.css); the `landscape-phone` variant
├── room.ts                               # royaltyRoomKind: the Royalty Room kind's RoomKindModule (server-safe, exported as ./room)
├── room-signals.ts                       # RoyaltySignal + royaltySignals(before, after) + isRoyaltySignal: play analytics signals
├── game-archive.ts                       # GameArchive (v2: + the tribute it was dealt after; v1 still reads): one finished Game, its arktype
│                                         #   validator, archivedDeal (its starting hands) + archivePath (YYYY/MM/DD/<slug>-<game>.json)
├── room-kind/                            # Server-side Room kind: reducer (intent dispatch, deal, replay), redaction (what
│                                         #   clients see of each event kind; fails closed), types, play-log, moves, seating, tribute (ask/return/finish + replay), table (per-recipient
│                                         #   snapshot), session-tally (titles per Player, for the summary),
│                                         #   bot-driver, metrics (OTel), invariants (cards conserved and seating checked
│                                         #   after every step, through @projects/room-protocol/invariant; the property test uses them too),
│                                         #   plus test harnesses (_table-harness, _room-test-utils, _metrics-test-utils);
│                                         #   reducer.properties.test.ts (fast-check Sessions: cards conserved through Tributes, no Table or event
│                                         #   leaks a hand or a seed, hit asks land with the King/Queen, tally and seating hold, any log tail replays right)
├── log-sheet/                            # Below 640px: log-chat-sheet (the ticker at the top of the dock + the non-modal Log | Chat Sheet resting on the dock;
│                                         #   newest 20 entries + Show all), ticker.ts (pure: log line, newest feed, unread count), use-log-sheet,
│                                         #   use-dock-inset (`--dock-inset`: where the sheet's viewport ends, so it never covers the dock), use-rendered (the ticker hidden ⇒ the side chat shows)
├── motion/                               # Turn and play motion: play-motion.ts (pure: playMotion(prev, next) → a play or a won Trick,
│                                         #   motionNames: which cards/Seats carry a view-transition-name before and after), table-moments
│                                         #   (solo and Room Tables → TableMoment), use-play-motion (draws the Table a frame late inside a
│                                         #   `royalty-play` view transition), transform-only (group animations → transform alone),
│                                         #   use-staged-transition (the frame-late drawing both motions share), tribute-motion + use-tribute-motion
│                                         #   (a Tribute hit: the card flies from the target's Seat to the asker's)
├── vibrate/                              # Opt-in Vibrate: vibration-cue.ts (pure: vibrationCue(prev, next, viewer) → your-turn | game-end, solo and
│                                         #   Room TurnMoments), vibrate.ts (buzz, deviceVibrate, canVibrate), vibrate-pref (the `royalty:prefs` row,
│                                         #   off by default; useVibratePref), use-vibration-cues, vibrate-setting (the Game actions switch)
├── seat/                                 # human-seat, opponent-seat, seat-badge, seat-utils (SEAT_NAME: North/East/South/West);
│                                         #   play-label (pure: the Play button names the selection's Hand type, "Play doubles")
├── tribute/                              # tribute-panel (on the Table: banner, the 52-card grid at 640px+, ask-history), tribute-status (the banner),
│                                         #   tribute-dock (your hand as a fan; a phone's ask-picker, rank then suit; return-selector: Return N from the fan),
│                                         #   tribute-banner (pure: the tribute in words, the latest ask's hit or miss), use-last-tribute-step;
│                                         #   tribute-moves (human ask/return, TributeView); tribute-bundle (pure: TributeBundle, the active tribute,
│                                         #   effective hands, tributeHands: every Seat's next-Game cards so far; solo and Rooms)
├── strategy/                             # easy, hard bot strategies (hard's scoring reads its knobs from tuning.ts); quick-plays (the human seat's one-tap plays)
└── card/
    ├── hand-listbox.tsx, card-face.tsx, card-grid.tsx, card-labels.ts
    ├── ask-state.ts                      # Pure: what a Tribute asker knows of a card (received, missed, held, open); the grid and the picker
    ├── fan-layout.ts                     # Pure: fanLayout (each card's offset and row: one overlapping row, two when one can't keep ≥24px strips; rank-group gaps), rankGroups
    └── use-row-width.ts                  # useRowWidth: a row's width (ResizeObserver), for the fan
```
