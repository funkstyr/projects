// A scenario is a script both Room hosts play: the Bun `RoomActor` in-process
// and this Worker's Durable Object in workerd. Each host plays it as its own
// clients would, then what everyone heard is compared (`transcript.ts`).

// Who takes part. `host` connects first, so founds the Room and is its
// `createdBy`; `watcher` has no identity (a Spectator) on either host.
export type Viewer = "host" | "bob" | "carol" | "watcher";

export type IntentPayload = Readonly<Record<string, string>>;

export type Step =
  // Opens a socket for the viewer (again, after a disconnect or a restart).
  | { readonly do: "connect"; readonly who: Viewer }
  // An intent with a fresh id, or `intentId` to resend one.
  | {
      readonly do: "send";
      readonly who: Viewer;
      readonly kind: string;
      readonly payload?: IntentPayload;
      readonly intentId?: string;
    }
  // The viewer's socket closes; their Seat's vacate grace starts.
  | { readonly do: "disconnect"; readonly who: Viewer }
  // Every socket drops and the Room is rebuilt from what it stored (the Bun
  // server restarting; the Durable Object evicted).
  | { readonly do: "restart" }
  // Every pending vacate grace runs out.
  | { readonly do: "graceRunsOut" }
  // `count` events of `kind` from the host written straight into the stored
  // log, then a restart so the Room reads them: how a long Room's log looks.
  | { readonly do: "seedLog"; readonly kind: string; readonly count: number };

export type Scenario = {
  readonly name: string;
  readonly steps: ReadonlyArray<Step>;
};

// What one host made of a scenario, before normalizing.
export type HostRun = {
  // Each socket the scenario opened, in order, with everything it heard.
  readonly sockets: ReadonlyArray<HeardSocket>;
  // The host's id for each viewer that has one.
  readonly ids: ReadonlyMap<string, Viewer>;
  // The kind of each stored event, oldest first.
  readonly storedKinds: ReadonlyArray<string>;
};

export type HeardSocket = { readonly who: Viewer; readonly heard: ReadonlyArray<HeardMessage> };

export type HeardMessage = {
  readonly kind: string;
  readonly payload?: unknown;
  readonly from?: unknown;
};

// Intents the scenario sends to know a socket has heard everything sent
// before: no kind takes them, so each is refused to its sender alone.
export const BARRIER_KIND = "diff.barrier";

// Stands for the slug of the Room the host opens to play again: each host
// puts in its own (`payloadFor`). The Bun server's host made it with a create
// call first; on the Worker the closed Room founds it.
export const NEXT_ROOM = "$next";

export function nextRoomSlug(slug: string): string {
  return `${slug}nx`;
}

export function payloadFor(payload: IntentPayload | undefined, slug: string): IntentPayload {
  return Object.fromEntries(
    Object.entries(payload ?? {}).map(([key, value]) => [
      key,
      value === NEXT_ROOM ? nextRoomSlug(slug) : value,
    ]),
  );
}

export function intentIdFor(who: Viewer, index: number): string {
  return `${who}-${index}`;
}
