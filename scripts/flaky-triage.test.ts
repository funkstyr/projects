import { describe, expect, test } from "bun:test";

import type { FlakyLedger, FlakySpec } from "./flaky-ledger";
import { flakeKey, issueBody, keyInBody, repeatFlakes, specPath, triagePlan } from "./flaky-triage";
import type { RepeatFlake, TriageIssue } from "./flaky-triage";

const PHONE: FlakySpec = {
  project: "phone",
  file: "royalty.spec.ts",
  title: "royalty.spec.ts › the Table fits a phone",
};

const ROOMS: FlakySpec = {
  project: "rooms",
  file: "rooms/lobby.spec.ts",
  title: "rooms/lobby.spec.ts › quick match joins the oldest table",
};

const NOW = new Date("2026-12-10T12:00:00.000Z");

function ledger(
  runId: number,
  date: string,
  flaky: Array<FlakySpec>,
  group = "pages",
): FlakyLedger {
  return { version: 1, sha: `sha${runId}`, runId, date, group, flaky };
}

const REPO = "https://github.com/owner/repo";

describe("flakeKey", () => {
  test("is stable for a spec and differs by project, file or title", () => {
    expect(flakeKey(PHONE)).toBe(flakeKey({ ...PHONE }));
    expect(flakeKey(PHONE)).toMatch(/^[0-9a-f]{12}$/);
    expect(
      new Set([
        flakeKey(PHONE),
        flakeKey({ ...PHONE, project: "chromium" }),
        flakeKey({ ...PHONE, file: "other.spec.ts" }),
        flakeKey({ ...PHONE, title: "royalty.spec.ts › another" }),
      ]).size,
    ).toBe(4);
  });
});

describe("repeatFlakes", () => {
  test("keeps specs that flaked in more than one run this week, most runs first", () => {
    const flakes = repeatFlakes(
      [
        ledger(1, "2026-12-08T10:00:00.000Z", [PHONE, ROOMS]),
        ledger(2, "2026-12-09T10:00:00.000Z", [PHONE]),
        ledger(3, "2026-12-10T10:00:00.000Z", [PHONE, ROOMS]),
      ],
      NOW,
    );

    expect(flakes.map((f) => [f.spec.title, f.runs.map((r) => r.runId)])).toEqual([
      [PHONE.title, [3, 2, 1]],
      [ROOMS.title, [3, 1]],
    ]);
  });

  test("leaves out a spec that flaked once, and runs older than seven days", () => {
    const flakes = repeatFlakes(
      [
        ledger(1, "2026-12-01T10:00:00.000Z", [PHONE]),
        ledger(2, "2026-12-09T10:00:00.000Z", [PHONE, ROOMS]),
      ],
      NOW,
    );

    expect(flakes).toEqual([]);
  });

  test("counts a run once, however many of its ledgers name the spec", () => {
    const flakes = repeatFlakes(
      [
        ledger(1, "2026-12-09T10:00:00.000Z", [PHONE]),
        ledger(1, "2026-12-09T10:00:00.000Z", [PHONE]),
      ],
      NOW,
    );

    expect(flakes).toEqual([]);
  });
});

// Run n reported at 10:00 UTC on 2026-12-0n.
function flakeOf(spec: FlakySpec, runIds: Array<number>): RepeatFlake {
  return {
    key: flakeKey(spec),
    spec,
    runs: runIds.map((runId) => ({
      runId,
      sha: `sha${runId}`,
      date: `2026-12-0${runId}T10:00:00.000Z`,
    })),
  };
}

describe("issueBody", () => {
  test("carries the spec's marker, its runs linked, and how to triage it", () => {
    const body = issueBody(flakeOf(PHONE, [3, 1]), REPO);

    expect(keyInBody(body)).toBe(flakeKey(PHONE));
    expect(body).toContain(`${REPO}/actions/runs/3`);
    expect(body).toContain("**2 runs** on `main` in the last 7 days");
    expect(body).toContain("`phone`");
    expect(body).toContain("`apps/e2e/tests/royalty.spec.ts`");
    expect(body).toContain(PHONE.title);
  });
});

describe("specPath", () => {
  test("is the spec's path from the repo root, for tests/ and web-tests/ alike", () => {
    expect([
      specPath({ ...PHONE, file: "rooms/lobby.spec.ts" }),
      specPath({ ...PHONE, file: "../web-tests/chat.spec.ts" }),
    ]).toEqual(["apps/e2e/tests/rooms/lobby.spec.ts", "apps/e2e/web-tests/chat.spec.ts"]);
  });
});

describe("keyInBody", () => {
  test("is null for a body without the marker", () => {
    expect(keyInBody("A flaky test, reported by hand.")).toBeNull();
  });
});

describe("triagePlan", () => {
  const flake = flakeOf(PHONE, [3, 1]);

  const issue = (overrides: Partial<TriageIssue>): TriageIssue => ({
    number: 7,
    state: "OPEN",
    stateReason: null,
    closedAt: null,
    body: issueBody(flakeOf(PHONE, [1]), REPO),
    ...overrides,
  });

  test("opens an issue for a spec that has none", () => {
    const [action] = triagePlan([flake], [], REPO);

    expect(action).toEqual({
      kind: "create",
      title: `Flaky e2e: [phone] ${PHONE.title}`,
      body: issueBody(flake, REPO),
    });
  });

  test("updates the spec's open issue instead of opening another", () => {
    expect(triagePlan([flake], [issue({})], REPO)).toEqual([
      { kind: "update", number: 7, body: issueBody(flake, REPO), reopen: false },
    ]);
  });

  test("leaves an open issue alone when nothing new flaked", () => {
    expect(triagePlan([flake], [issue({ body: issueBody(flake, REPO) })], REPO)).toEqual([]);
  });

  const fixed = (closedAt: string): TriageIssue =>
    issue({ state: "CLOSED", stateReason: "COMPLETED", closedAt });

  test("reopens an issue closed as fixed when the spec flaked after the close", () => {
    expect(triagePlan([flake], [fixed("2026-12-02T12:00:00.000Z")], REPO)).toEqual([
      { kind: "update", number: 7, body: issueBody(flake, REPO), reopen: true },
    ]);
  });

  test("leaves an issue closed as fixed alone while its runs all predate the close", () => {
    const closedAfterRuns = fixed("2026-12-03T12:00:00.000Z");

    expect(triagePlan([flake], [closedAfterRuns], REPO)).toEqual([]);
    expect(
      triagePlan([flake], [{ ...closedAfterRuns, body: issueBody(flake, REPO) }], REPO),
    ).toEqual([]);
  });

  test.each(["NOT_PLANNED", "DUPLICATE"])("respects an issue closed as %s", (stateReason) => {
    const declined = issue({ state: "CLOSED", stateReason, closedAt: "2026-12-02T12:00:00.000Z" });

    expect(triagePlan([flake], [declined], REPO)).toEqual([]);
  });

  test("prefers the open issue when a spec has an open and a closed one", () => {
    const closed = { ...fixed("2026-12-02T12:00:00.000Z"), number: 5 };

    expect(triagePlan([flake], [closed, issue({})], REPO).map((a) => a.kind)).toEqual(["update"]);
    expect(triagePlan([flake], [closed, issue({})], REPO)[0]).toMatchObject({ number: 7 });
  });

  test("ignores issues without a marker or for other specs", () => {
    const others = [
      issue({ body: "by hand" }),
      issue({ body: issueBody(flakeOf(ROOMS, [1, 2]), REPO) }),
    ];

    expect(triagePlan([flake], others, REPO).map((a) => a.kind)).toEqual(["create"]);
  });
});
