import { expect, it } from "vitest";

import { slugOf } from "./_ids-test-utils";
import { tablesToShow } from "./open-game-tables";

const table = (slug: string, humanSeats: number, queued = 0) => ({
  slug: slugOf(slug),
  kind: "royalty",
  waitingSince: 0,
  humanSeats,
  queued,
});

const rooms = [table("one1", 1), table("full", 4, 2), table("three", 3)];

it("shows every table when full ones aren't hidden", () => {
  expect(tablesToShow(rooms, false)).toEqual(rooms);
});

it("hides only tables with four human Seats", () => {
  expect(tablesToShow(rooms, true).map((r) => r.slug)).toEqual(["one1", "three"]);
});
