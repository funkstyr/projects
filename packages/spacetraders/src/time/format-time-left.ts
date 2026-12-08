const plural = (count: number, unit: string): string => `${count} ${unit}${count === 1 ? "" : "s"}`;

// How long until `iso`, from `now`, in words a screen reader reads as written: "under a minute
// left", "14 minutes left", "2 hours 5 minutes left"; "expired" once it has passed.
export function formatTimeLeft(iso: string, now: number): string {
  const ms = Date.parse(iso) - now;

  if (ms <= 0) {
    return "expired";
  }

  const minutes = Math.floor(ms / 60_000);

  if (minutes < 1) {
    return "under a minute left";
  }

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (hours === 0) {
    return `${plural(minutes, "minute")} left`;
  }

  return rest === 0
    ? `${plural(hours, "hour")} left`
    : `${plural(hours, "hour")} ${plural(rest, "minute")} left`;
}
