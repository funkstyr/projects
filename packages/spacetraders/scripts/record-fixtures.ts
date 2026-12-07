import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  SPACETRADERS_BASE_URL,
  acceptContract,
  configureSpaceTraders,
  dockShip,
  extractResources,
  getAgent,
  getAgents,
  getContracts,
  getMarket,
  getMyAgent,
  getMyShip,
  getMyShips,
  getShipyard,
  getStatus,
  getSystemWaypoints,
  getWaypoint,
  navigateShip,
  orbitShip,
  refuelShip,
  register,
  sellCargo,
} from "@projects/spacetraders-api/sdk";
import type { TradeSymbol } from "@projects/spacetraders-api/sdk";

type Json = string | number | boolean | null | Array<Json> | { [key: string]: Json };

type Recorded = { method: string; path: string; status: number; body: unknown };

const FIXTURES_DIR = fileURLToPath(new URL("../fixtures/", import.meta.url));
const ACCOUNT_TOKEN = Bun.env["SPACETRADERS_ACCOUNT_TOKEN"];
const PAGE_SIZE = 20;

if (ACCOUNT_TOKEN === undefined || ACCOUNT_TOKEN === "") {
  console.error("SPACETRADERS_ACCOUNT_TOKEN is not set (put it in packages/spacetraders/.env).");
  process.exit(1);
}

let token: string | undefined = ACCOUNT_TOKEN;
let current: Array<Recorded> = [];

const skipped: Array<string> = [];
const written: Array<string> = [];

function scrubJson(text: string): string {
  return JSON.stringify(JSON.parse(text), (key: string, inner: Json): Json =>
    key === "token" || key === "accountId" || key.toLowerCase() === "authorization"
      ? "<scrubbed>"
      : inner,
  );
}

function parseBody(text: string): Recorded["body"] {
  try {
    return JSON.parse(scrubJson(text));
  } catch {
    return "<non-json response>";
  }
}

async function recordingFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const response = await fetch(request.clone());
  const text = await response.clone().text();
  const url = new URL(request.url);

  current.push({
    method: request.method,
    path: url.pathname.replace(/^\/v2/, "") + url.search,
    status: response.status,
    body: parseBody(text),
  });

  return response;
}

const recorder: typeof fetch = Object.assign(recordingFetch, {
  preconnect: (url: string | URL) => fetch.preconnect(url),
});

configureSpaceTraders({ getToken: () => token, fetch: recorder });

async function save(name: string): Promise<void> {
  await writeFile(`${FIXTURES_DIR}${name}.json`, `${JSON.stringify(current, null, 2)}\n`);
  written.push(name);
}

// Runs one scenario: records every request it makes, then writes the file.
// An error is fatal unless the scenario expects one (the response is still recorded).
async function scenario<T>(
  name: string,
  run: () => Promise<T>,
  options: { expectError?: boolean } = {},
): Promise<T | undefined> {
  current = [];

  try {
    const result = await run();
    await save(name);

    return result;
  } catch (error) {
    if (options.expectError === true && current.length > 0) {
      await save(name);

      return undefined;
    }

    const status = current.at(-1)?.status;
    const message = error instanceof Error ? error.message : "request failed";
    console.log(
      `SKIP ${name}: ${message} (status ${status ?? "none"}) ${JSON.stringify(current.at(-1)?.body)}`,
    );
    skipped.push(name);

    return undefined;
  }
}

function skip(name: string, reason: string): void {
  console.log(`SKIP ${name}: ${reason}`);
  skipped.push(name);
}

async function sleepUntil(iso: string): Promise<void> {
  const ms = new Date(iso).getTime() - Date.now() + 1500;

  if (ms > 0) {
    console.log(`waiting ${Math.ceil(ms / 1000)}s until ${iso}`);
    await Bun.sleep(ms);
  }
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

async function main(): Promise<void> {
  await mkdir(FIXTURES_DIR, { recursive: true });

  const callsign = `PRJ-FX-${Date.now().toString(36).toUpperCase().slice(-7)}`;
  console.log(`registering ${callsign}`);

  const registered = await scenario("register", async () => {
    const { data } = await register({ body: { symbol: callsign, faction: "COSMIC" } });

    return data.data;
  });

  if (registered === undefined) {
    console.error("register failed; nothing else can be recorded.");
    process.exit(1);
  }

  token = registered.token;
  const hq = registered.agent.headquarters;
  const systemSymbol = hq.split("-").slice(0, 2).join("-");
  const shipSymbol = registered.ships?.[0]?.symbol ?? `${callsign}-1`;
  const contractId = registered.contract.id;

  await scenario("status", () => getStatus());
  await scenario("my-agent", () => getMyAgent());
  await scenario("my-ships", () => getMyShips());
  await scenario("ship", () => getMyShip({ path: { shipSymbol } }));

  const waypoints = await scenario("system-waypoints", async () => {
    const all: Array<{
      symbol: string;
      type: string;
      x: number;
      y: number;
      traits: Array<{ symbol: string }>;
    }> = [];

    for (let page = 1; ; page += 1) {
      // oxlint-disable-next-line no-await-in-loop -- pages are sequential
      const { data } = await getSystemWaypoints({
        path: { systemSymbol },
        query: { page, limit: PAGE_SIZE },
      });

      all.push(...data.data);

      if (all.length >= data.meta.total || data.data.length === 0) {
        break;
      }
    }

    return all;
  });

  const hqWaypoint = waypoints?.find((w) => w.symbol === hq);

  const asteroids = (waypoints ?? [])
    .filter((w) => w.type === "ENGINEERED_ASTEROID")
    .toSorted((a, b) => (hqWaypoint ? distance(a, hqWaypoint) - distance(b, hqWaypoint) : 0));

  const asteroid = asteroids[0];

  await scenario("waypoint", () => getWaypoint({ path: { systemSymbol, waypointSymbol: hq } }));

  await scenario("orbit", () => orbitShip({ path: { shipSymbol } }));

  await scenario(
    "error-not-docked",
    () => sellCargo({ path: { shipSymbol }, body: { symbol: "IRON_ORE", units: 1 } }),
    { expectError: true },
  );

  await scenario(
    "error-401",
    async () => {
      const saved = token;
      token = "invalid-token-for-401-fixture";

      try {
        return await getMyAgent();
      } finally {
        token = saved;
      }
    },
    { expectError: true },
  );

  let mined: TradeSymbol | undefined;

  if (asteroid === undefined) {
    skip("navigate", "no ENGINEERED_ASTEROID in the HQ system");
    skip("extract", "no ENGINEERED_ASTEROID in the HQ system");
  } else {
    const out = await scenario("navigate", async () => {
      const { data } = await navigateShip({
        path: { shipSymbol },
        body: { waypointSymbol: asteroid.symbol },
      });

      return data.data;
    });

    if (out === undefined) {
      skip("extract", "navigation to the asteroid failed");
    } else {
      await sleepUntil(out.nav.route.arrival);

      const extracted = await scenario("extract", async () => {
        const { data } = await extractResources({ path: { shipSymbol } });

        return data.data;
      });

      mined = extracted?.extraction.yield.symbol;

      // Return to HQ (not recorded as its own scenario: same shape as `navigate`).
      current = [];

      try {
        const { data } = await navigateShip({ path: { shipSymbol }, body: { waypointSymbol: hq } });
        await sleepUntil(data.data.nav.route.arrival);
      } catch (error) {
        console.log(`could not return to HQ: ${error instanceof Error ? error.message : "error"}`);
      }
    }
  }

  await scenario("dock", () => dockShip({ path: { shipSymbol } }));

  const market = await scenario("market", async () => {
    const { data } = await getMarket({ path: { systemSymbol, waypointSymbol: hq } });

    return data.data;
  });

  if (mined === undefined) {
    skip("sell", "nothing was mined");
  } else if (market?.tradeGoods === undefined) {
    skip("sell", "HQ market lists no trade goods");
  } else if (!market.tradeGoods.some((good) => good.symbol === mined)) {
    skip("sell", `HQ market does not trade ${mined}`);
  } else {
    await scenario("sell", () =>
      sellCargo({ path: { shipSymbol }, body: { symbol: mined, units: 1 } }),
    );
  }

  await scenario("refuel", () => refuelShip({ path: { shipSymbol }, body: { units: 1 } }));

  const shipyardWaypoint = waypoints?.find((w) => w.traits.some((t) => t.symbol === "SHIPYARD"));

  if (shipyardWaypoint === undefined) {
    skip("shipyard", "no waypoint with a SHIPYARD trait");
  } else {
    await scenario("shipyard", () =>
      getShipyard({ path: { systemSymbol, waypointSymbol: shipyardWaypoint.symbol } }),
    );
  }

  await scenario("contracts", () => getContracts());
  await scenario("accept-contract", () => acceptContract({ path: { contractId } }));
  skip("deliver/fulfill", "needs the ship at the contract's delivery waypoint with matching cargo");

  await scenario("agents-page-1", () => getAgents({ query: { page: 1, limit: PAGE_SIZE } }));
  await scenario("agent", () => getAgent({ path: { agentSymbol: callsign } }));

  console.log(`\nbase ${SPACETRADERS_BASE_URL}\ncallsign ${callsign}`);
  console.log(`written: ${written.join(", ")}`);
  console.log(`skipped: ${skipped.join(", ") || "none"}`);
}

await main();
