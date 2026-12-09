import { type } from "arktype";

import type { HeardMessage, HostRun, Viewer } from "./scenario";

// What both hosts must agree on, in terms neither host owns: each socket's
// messages with the host's ids swapped for the viewer's name, and the kinds
// of the stored log.
export type Transcript = {
  readonly sockets: ReadonlyArray<{ readonly who: Viewer; readonly heard: ReadonlyArray<string> }>;
  readonly stored: ReadonlyArray<string>;
};

// How the hosts differ by design, so left out: presence (Members and their
// slots on the Bun server, Seat names for guests on the Worker) and typing,
// which reaches Members on one and seated guests on the other.
const HOST_OWN = /^(room\.member_|room\.snapshot$|chat\.typing$)/;

const recentEvents = type({
  recentEvents: type({ kind: "string", "payload?": "unknown", "from?": "unknown" }).array(),
});

const barrier = type({ intentId: /^barrier-/ });

// A late joiner's chat so far: inside the Bun server's Room snapshot, and on
// the Worker as the messages it sends before the first view.
function withHistory(message: HeardMessage): ReadonlyArray<HeardMessage> {
  if (message.kind !== "room.snapshot") {
    return [message];
  }

  const snapshot = recentEvents(message.payload);

  if (snapshot instanceof type.errors) {
    throw new Error(`room.snapshot: ${snapshot.summary}`);
  }

  return snapshot.recentEvents.filter((event) => event.kind === "chat.message_sent");
}

function compared(message: HeardMessage): boolean {
  return !HOST_OWN.test(message.kind) && !barrier.allows(message.payload);
}

export function transcriptOf(run: HostRun): Transcript {
  const named = (text: string): string =>
    [...run.ids].reduce((out, [id, who]) => out.replaceAll(id, who), text);

  const line = (message: HeardMessage): string =>
    named(
      `${message.kind} from=${JSON.stringify(message.from ?? null)} ${JSON.stringify(message.payload ?? null)}`,
    );

  return {
    sockets: run.sockets.map(({ who, heard }) => ({
      who,
      heard: heard.flatMap(withHistory).filter(compared).map(line),
    })),
    stored: run.storedKinds.filter((kind) => !HOST_OWN.test(kind)),
  };
}
