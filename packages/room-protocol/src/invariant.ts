// Runtime invariants: facts a Room's state and log must keep, checked where they could break
// (an append, a step, a value read back from storage). A broken one is a bug, not bad input.
// What happens then is the host's choice: by default it throws, which tests, dev and Previews
// keep, so the bug stops the step and shows; production hosts call `reportInvariantsTo` once at
// startup, so it is logged as `invariant_failed` at error level and the Room carries on.
// No I/O and no imports, so the rooms-worker bundles it.

// What the failure log carries: plain values only, never cards or secrets.
export type InvariantDetail = Readonly<Record<string, string | number | boolean | null>>;

export type InvariantFailure = { name: string; detail: InvariantDetail };

export class InvariantError extends Error {
  readonly failure: InvariantFailure;

  constructor(failure: InvariantFailure) {
    super(`invariant failed: ${failure.name} ${JSON.stringify(failure.detail)}`);
    this.name = "InvariantError";
    this.failure = failure;
  }
}

// Where failures go: null throws. One per isolate or process, set by the host.
let report: ((failure: InvariantFailure) => void) | null = null;

// Production: log each failure instead of throwing.
export function reportInvariantsTo(log: (failure: InvariantFailure) => void): void {
  report = log;
}

// The default: throw. Tests call it to undo `reportInvariantsTo`.
export function throwOnInvariants(): void {
  report = null;
}

// Answers `condition`. When it's false, throws an `InvariantError`, or (once a host asked for
// it) reports the failure and answers false, so the caller can fall back.
export function invariant(condition: boolean, name: string, detail: InvariantDetail = {}): boolean {
  if (condition) {
    return true;
  }

  if (report === null) {
    throw new InvariantError({ name, detail });
  }

  report({ name, detail });

  return false;
}
