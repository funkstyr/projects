import { isDeepStrictEqual } from "node:util";

// Characters of context shown on each side of a difference.
const CONTEXT = 60;

// Where the live and rebuilt values first differ, as `label` and both sides'
// JSON around that point; null when they are equal.
export function firstDifference<T>(live: T, rebuilt: T, label: string): string | null {
  if (isDeepStrictEqual(live, rebuilt)) {
    return null;
  }

  // Wrapped, so an undefined value still has a text.
  const liveText = JSON.stringify({ value: live });
  const rebuiltText = JSON.stringify({ value: rebuilt });
  let at = 0;

  while (at < liveText.length && liveText[at] === rebuiltText[at]) {
    at += 1;
  }

  const from = Math.max(0, at - CONTEXT);
  const around = (text: string): string => `…${text.slice(from, at + CONTEXT)}…`;

  return `${label}: live ${around(liveText)}, rebuilt ${around(rebuiltText)}`;
}
