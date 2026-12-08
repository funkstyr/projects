// Server frames the client couldn't decode: a protocol drift between a deployed server and a
// cached client, which a player only sees as a Room that stopped updating. The socket hook
// tells every listener; an app forwards them to its error reporter (game-shell's).

export type RoomDecodeFailure = {
  // The frame's `kind` when it had one, so a report names the event that drifted.
  kind: string | undefined;
  error: string;
};

type Listener = (failure: RoomDecodeFailure) => void;

const listeners = new Set<Listener>();

// Calls `listener` on every decode failure from now on; returns how to stop.
export function onRoomDecodeFailure(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

// The frame's `kind` string, read without a parser: game-shell's error reporter, which
// imports this module, is in every page's first load, and arktype would add several kB to it.
const KIND = /"kind"\s*:\s*"([^"\\]{1,100})"/;

function frameKind(raw: string): string | undefined {
  return KIND.exec(raw)?.[1];
}

export function reportRoomDecodeFailure(raw: string, error: string): void {
  const failure = { kind: frameKind(raw), error };

  for (const listener of listeners) {
    listener(failure);
  }
}
