const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const relative = new Intl.RelativeTimeFormat("en-US", { numeric: "always" });

// How long ago `iso` was, from `now`: "just now" under a minute, then whole minutes, hours or days.
export function formatAge(iso: string, now: number): string {
  const ms = Math.max(0, now - Date.parse(iso));

  if (ms < MINUTE_MS) {
    return "just now";
  }

  if (ms < HOUR_MS) {
    return relative.format(-Math.floor(ms / MINUTE_MS), "minute");
  }

  if (ms < DAY_MS) {
    return relative.format(-Math.floor(ms / HOUR_MS), "hour");
  }

  return relative.format(-Math.floor(ms / DAY_MS), "day");
}
