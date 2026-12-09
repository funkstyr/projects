import { describe, expect, test } from "bun:test";

import { fixtureViolations } from "./check-wire-fixtures";

// `git diff --name-status -M` output: status, tab, path (two paths for a rename or copy).
const diff = (...lines: Array<string>) => lines.join("\n");

describe("fixtureViolations", () => {
  test("passes added fixtures and changes outside the fixtures", () => {
    expect(
      fixtureViolations(
        diff(
          "A\tpackages/room-protocol/fixtures/events/royalty.played.with-bomb.json",
          "M\tpackages/room-protocol/src/royalty.ts",
          "D\tpackages/royalty/src/old.ts",
          "",
        ),
      ),
    ).toEqual([]);
  });

  test("names each edited, deleted, retyped or renamed-away fixture", () => {
    expect(
      fixtureViolations(
        diff(
          "M\tpackages/room-protocol/fixtures/events/royalty.played.current.json",
          "D\tpackages/room-protocol/fixtures/intents/room.leave.current.json",
          "T\tpackages/room-protocol/fixtures/intents/chat.typing_ping.current.json",
          "R100\tpackages/room-protocol/fixtures/intents/royalty.pass.current.json\tpackages/room-protocol/fixtures/intents/royalty.pass.old.json",
        ),
      ),
    ).toEqual([
      {
        path: "packages/room-protocol/fixtures/events/royalty.played.current.json",
        change: "edited",
      },
      {
        path: "packages/room-protocol/fixtures/intents/room.leave.current.json",
        change: "deleted",
      },
      {
        path: "packages/room-protocol/fixtures/intents/chat.typing_ping.current.json",
        change: "edited",
      },
      {
        path: "packages/room-protocol/fixtures/intents/royalty.pass.current.json",
        change: "renamed",
      },
    ]);
  });

  // A copy leaves the original in place, which is how a new variant is often started.
  test("passes a fixture copied to a new file", () => {
    expect(
      fixtureViolations(
        "C90\tpackages/room-protocol/fixtures/intents/royalty.pass.current.json\tpackages/room-protocol/fixtures/intents/royalty.pass.with-reason.json",
      ),
    ).toEqual([]);
  });

  test("passes a file moved into the fixtures from elsewhere", () => {
    expect(
      fixtureViolations(
        "R100\tscratch/royalty.pass.json\tpackages/room-protocol/fixtures/intents/royalty.pass.v2.json",
      ),
    ).toEqual([]);
  });
});
