type DeadlineOptions = {
  // Date and time; else the date alone (a table column).
  withTime?: boolean;
  // Defaults to the browser's zone.
  timeZone?: string;
};

// A deadline (ISO, UTC) as the user's local date, and time when there is room for it.
export function formatDeadline(iso: string, options: DeadlineOptions = {}): string {
  const format: Intl.DateTimeFormatOptions = { dateStyle: "medium" };

  if (options.withTime === true) {
    format.timeStyle = "short";
  }

  if (options.timeZone !== undefined) {
    format.timeZone = options.timeZone;
  }

  return new Intl.DateTimeFormat("en-US", format).format(new Date(iso));
}
