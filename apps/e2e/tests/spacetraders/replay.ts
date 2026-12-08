import { expect, test as base } from "@playwright/test";
import type { Page } from "@playwright/test";
import { type } from "arktype";
import type { Type } from "arktype";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { findEntry } from "./fixture-match";
import type { FixtureEntry } from "./fixture-match";
import { trackRequests } from "./settle";

const fixtureSchema: Type<Array<FixtureEntry>> = type({
  method: "string",
  path: "string",
  status: "number",
  body: "unknown",
}).array();

const FIXTURES = fileURLToPath(
  new URL("../../../../packages/spacetraders/fixtures/", import.meta.url),
);

const API = "https://api.spacetraders.io/v2";
const LOCAL_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1"]);

// The recorded agent: fixtures' tokens are scrubbed, so any token stands in for its own.
export const AGENT_SYMBOL = "PRJ-FX-XDKL258";
export const AGENT_TOKEN = "e2e-agent-token";

// status.json's resetDate: an agent from an earlier reset would read as wiped.
const RESET_DATE = "2026-12-06";

// A fixture's entries as recorded (or hand-built), for serveEntries.
export function loadFixture(name: string): Array<FixtureEntry> {
  const json: unknown = JSON.parse(readFileSync(`${FIXTURES}${name}.json`, "utf8"));

  return fixtureSchema.assert(json);
}

// A fixture's first response body, checked against `schema`. Keys the schema doesn't name stay.
export function fixtureBody<T extends Type>(name: string, schema: T): T["infer"] {
  return schema.assert(loadFixture(name)[0]?.body);
}

// Every entry's body of a fixture (a paged list's pages), each checked against `schema`.
export function fixtureBodies<T extends Type>(name: string, schema: T): Array<T["infer"]> {
  return loadFixture(name).map((entry) => schema.assert(entry.body));
}

// Serves `entries` for api.spacetraders.io. A later call's entries win over earlier ones (as a
// later route does in Playwright); a request none of them answers falls through to the guard.
export async function serveEntries(
  page: Page,
  entries: ReadonlyArray<FixtureEntry>,
): Promise<void> {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const entry = findEntry(entries, request.method(), new URL(request.url()));

    if (entry === undefined) {
      await route.fallback();

      return;
    }

    await route.fulfill({
      status: entry.status,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(entry.body),
    });
  });
}

// An agent row and the active-agent row, as packages/spacetraders' session store keeps them.
type SeedRow =
  | { id: string; token: string; resetDate: string; wiped: boolean }
  | { id: "active"; agentSymbol: string };

// TanStack DB's localStorage rows: `s:<id>` → { versionKey, data }.
function rows(...list: ReadonlyArray<SeedRow>): string {
  return JSON.stringify(
    Object.fromEntries(
      list.map((row) => [`s:${row.id}`, { versionKey: crypto.randomUUID(), data: row }]),
    ),
  );
}

function savedAgent(symbol: string, token: string): SeedRow {
  return { id: symbol, token, resetDate: RESET_DATE, wiped: false };
}

// Stores the recorded agent as the active one before the first load, and `others` as saved
// agents beside it (token `<symbol>-token`). Only the first load: a reload keeps what the app
// wrote since.
async function seedAgent(page: Page, others: ReadonlyArray<string>): Promise<void> {
  await page.addInitScript(
    ({ agents, active }) => {
      if (localStorage.getItem("spacetraders:agents") !== null) {
        return;
      }

      localStorage.setItem("spacetraders:agents", agents);
      localStorage.setItem("spacetraders:active", active);
    },
    {
      agents: rows(
        savedAgent(AGENT_SYMBOL, AGENT_TOKEN),
        ...others.map((symbol) => savedAgent(symbol, `${symbol}-token`)),
      ),
      active: rows({ id: "active", agentSymbol: AGENT_SYMBOL }),
    },
  );
}

type ReplayOptions = {
  // Seed the recorded agent as the active one (default). Off for the Connect screen.
  seed?: boolean;
  // Entries after the named fixtures', so they win (hand-built responses).
  extra?: ReadonlyArray<FixtureEntry>;
  // More saved (not active) agents beside the recorded one, by symbol.
  otherAgents?: ReadonlyArray<string>;
};

// Answers the SpaceTraders API from the named fixtures (packages/spacetraders/fixtures/<name>.json)
// and, unless `seed: false`, signs in as the recorded agent. Use with this file's `test`, which
// fails the test on any request the fixtures don't answer.
export async function replayFixtures(
  page: Page,
  names: ReadonlyArray<string>,
  { seed = true, extra = [], otherAgents = [] }: ReplayOptions = {},
): Promise<void> {
  if (seed) {
    await seedAgent(page, otherAgents);
  }

  await serveEntries(page, [...names.flatMap(loadFixture), ...extra]);
}

// The suite's `test`: no request leaves for another host, the live API included. Requests the
// fixtures don't answer are aborted and fail the test once it ends, listed. Service workers are
// blocked, since a request a worker makes bypasses page.route.
export const test = base.extend<{ hostGuard: void }>({
  serviceWorkers: "block",
  hostGuard: [
    async ({ page }, use) => {
      // Requests no fixture answered, and any to another host.
      const missed: Array<string> = [];

      await page.route(
        (url) => !LOCAL_HOSTS.has(url.hostname),
        async (route) => {
          missed.push(`${route.request().method()} ${route.request().url()}`);

          await route.abort();
        },
      );

      const requests = trackRequests(page);

      await use();

      // A request the last step started (a navigation's fetch) is answered or aborted before
      // the check, so a missing fixture fails every run, not only when the request was quick.
      const stillOpen = await requests.settle();

      expect([...missed, ...stillOpen], "requests no fixture answered").toEqual([]);
    },
    { auto: true },
  ],
});
