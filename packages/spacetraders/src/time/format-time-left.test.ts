import { expect, it } from "vitest";

import { formatTimeLeft } from "./format-time-left";

const NOW = Date.parse("2026-12-07T18:00:00Z");

const at = (minutes: number, seconds = 0) =>
  new Date(NOW + minutes * 60_000 + seconds * 1000).toISOString();

it("under a minute, then whole minutes", () => {
  expect(formatTimeLeft(at(0, 59), NOW)).toBe("under a minute left");
  expect(formatTimeLeft(at(1, 30), NOW)).toBe("1 minute left");
  expect(formatTimeLeft(at(29, 59), NOW)).toBe("29 minutes left");
});

it("hours and minutes from an hour", () => {
  expect(formatTimeLeft(at(60), NOW)).toBe("1 hour left");
  expect(formatTimeLeft(at(125), NOW)).toBe("2 hours 5 minutes left");
});

it("a time already past", () => {
  expect(formatTimeLeft(at(-1), NOW)).toBe("expired");
});
