import { ROYALTY_GAME_ACTION_RATE_LIMIT_COUNT } from "@projects/room-protocol/limits";
import { EVENT_LOG_CAP } from "@projects/room-server/room-step";

import { NEXT_ROOM } from "./scenario";
import type { Scenario, Step, Viewer } from "./scenario";

const connect = (who: Viewer): Step => ({ do: "connect", who });

const send = (who: Viewer, kind: string, payload?: Readonly<Record<string, string>>): Step =>
  payload === undefined ? { do: "send", who, kind } : { do: "send", who, kind, payload };

const claim = (who: Viewer): Step => send(who, "royalty.claim_seat");

const release = (who: Viewer): Step => send(who, "royalty.release_seat");

const say = (who: Viewer, text: string): Step => send(who, "chat.send_message", { text });

// A Player taking their Seat and leaving it again, `times` times over.
function sitAndStand(who: Viewer, times: number): Array<Step> {
  return Array.from({ length: times }, (_, i) => (i % 2 === 0 ? claim(who) : release(who)));
}

// Both hosts play each of these; `differential.runtime.test.ts` compares
// what everyone heard. Each names the fix it guards where one was made on
// one host first.
export const SCENARIOS: ReadonlyArray<Scenario> = [
  {
    name: "a Player gone past the grace gives their Seat back to a bot (#145)",
    steps: [
      connect("host"),
      connect("bob"),
      connect("watcher"),
      claim("host"),
      claim("bob"),
      { do: "disconnect", who: "bob" },
      { do: "graceRunsOut" },
    ],
  },
  {
    name: "a Player back within the grace keeps their Seat",
    steps: [
      connect("host"),
      connect("bob"),
      claim("bob"),
      { do: "disconnect", who: "bob" },
      connect("bob"),
      { do: "graceRunsOut" },
      say("bob", "still here"),
    ],
  },
  {
    name: "a closed Room refuses everyone but its host's Play again (#197)",
    steps: [
      connect("host"),
      connect("bob"),
      connect("watcher"),
      claim("host"),
      claim("bob"),
      say("bob", "gg"),
      send("host", "royalty.close_room"),
      release("bob"),
      say("bob", "anyone?"),
      release("host"),
      send("bob", "royalty.play_again", { nextSlug: NEXT_ROOM }),
      send("host", "royalty.play_again", { nextSlug: NEXT_ROOM }),
    ],
  },
  {
    name: "chat past its log cap never pushes out the Game's events (#203)",
    steps: [
      connect("host"),
      claim("host"),
      say("host", "before"),
      { do: "seedLog", kind: "chat.message_sent", count: EVENT_LOG_CAP + 10 },
      connect("host"),
      say("host", "after"),
      release("host"),
    ],
  },
  {
    name: "a late joiner hears the newest 100 messages however much the Game has moved since (#220)",
    steps: [
      connect("host"),
      { do: "seedLog", kind: "chat.message_sent", count: 120 },
      connect("host"),
      connect("bob"),
      connect("carol"),
      ...sitAndStand("host", 20),
      ...sitAndStand("bob", 20),
      ...sitAndStand("carol", 20),
      connect("watcher"),
    ],
  },
  {
    name: "a runaway Player meets the game-action budget",
    steps: [connect("host"), ...sitAndStand("host", ROYALTY_GAME_ACTION_RATE_LIMIT_COUNT + 2)],
  },
  {
    name: "an envelope resent after a reconnect is applied once",
    steps: [
      connect("host"),
      { do: "send", who: "host", kind: "royalty.claim_seat", intentId: "host-again" },
      { do: "disconnect", who: "host" },
      connect("host"),
      { do: "send", who: "host", kind: "royalty.claim_seat", intentId: "host-again" },
    ],
  },
  {
    name: "a restarted Room carries on from its stored log",
    steps: [
      connect("host"),
      connect("bob"),
      claim("host"),
      claim("bob"),
      say("bob", "before the restart"),
      { do: "restart" },
      connect("host"),
      connect("bob"),
      connect("watcher"),
      release("bob"),
      say("host", "after the restart"),
    ],
  },
];
