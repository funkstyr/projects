import type { TimerKind, TimerView } from "@projects/workout-timer/timer-app";

const VIEWS: ReadonlyArray<TimerView> = ["list", "edit", "run"];
const KINDS: ReadonlyArray<TimerKind> = ["set", "workout"];

// `/timer`'s search: which screen, which kind of timer, which timer.
export type TimerSearch = {
  view: TimerView;
  kind: TimerKind | undefined;
  id: string | undefined;
};

const LIST: TimerSearch = { view: "list", kind: undefined, id: undefined };

// Takes the raw search TanStack Router parsed from the URL; anything malformed opens the list.
// Checked by hand, not with arktype, so the app's entry chunk (which holds every route's
// validateSearch) carries no validator runtime.
// What the URL may hold, before it's checked.
type RawTimerSearch = { readonly view?: unknown; readonly kind?: unknown; readonly id?: unknown };

export function validateTimerSearch(search: RawTimerSearch): TimerSearch {
  const { view: rawView, kind: rawKind, id: rawId } = search;

  const view = VIEWS.find((v) => v === rawView);
  const kind = KINDS.find((k) => k === rawKind);
  // The router parses `?id=12` as a number: only a string names a timer.
  const id = rawId === String(rawId) ? rawId : undefined;

  const malformed =
    (rawView !== undefined && view === undefined) ||
    (rawKind !== undefined && kind === undefined) ||
    (rawId !== undefined && id === undefined);

  return malformed ? LIST : { view: view ?? "list", kind, id };
}
