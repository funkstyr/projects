import { describe, expect, it } from "vitest";

import { clientErrorBeacon, MAX_REPORT_BYTES, REPORTS_PER_WINDOW } from "./client-error-beacon";
import type { ClientErrorReport } from "./client-error-beacon";

const ORIGIN = "https://play.example";

const REPORT = {
  kind: "boundary",
  message: "Cannot read properties of undefined (reading 'board')",
  stack: "TypeError: Cannot read …\n    at Board (board.tsx:12:3)",
  url: "https://play.example/projects/royalty",
};

function beacon(body: string, origin: string | null = ORIGIN): Request {
  return new Request("https://api.example/client-errors", {
    method: "POST",
    headers: origin === null ? {} : { Origin: origin },
    body,
  });
}

function setup() {
  const logged: Array<ClientErrorReport> = [];
  let now = 1_000_000;

  const handle = clientErrorBeacon({
    allowedOrigins: [ORIGIN],
    log: (report) => logged.push(report),
    now: () => now,
  });

  return {
    logged,
    handle: (request: Request, client = "203.0.113.9") => handle(request, client),
    later: (ms: number) => {
      now += ms;
    },
  };
}

describe("clientErrorBeacon", () => {
  it("logs a well-formed report and answers 204", async () => {
    const { handle, logged } = setup();

    const response = await handle(beacon(JSON.stringify(REPORT)));

    expect(response.status).toBe(204);
    expect(logged).toEqual([REPORT]);
  });

  it("refuses an oversized report unread, and one that isn't a report", async () => {
    const { handle, logged } = setup();
    const huge = JSON.stringify({ ...REPORT, stack: "x".repeat(MAX_REPORT_BYTES) });

    expect((await handle(beacon(huge))).status).toBe(413);
    expect((await handle(beacon(JSON.stringify({ ...REPORT, kind: "other" })))).status).toBe(400);
    expect((await handle(beacon("{"))).status).toBe(400);
    expect(logged).toEqual([]);
  });

  it("refuses a page from another origin, or none", async () => {
    const { handle, logged } = setup();

    expect((await handle(beacon(JSON.stringify(REPORT), "https://evil.example"))).status).toBe(403);
    expect((await handle(beacon(JSON.stringify(REPORT), null))).status).toBe(403);
    expect(logged).toEqual([]);
  });

  it("rate-limits each client per minute, and lets it report again the next minute", async () => {
    const { handle, logged, later } = setup();
    const body = JSON.stringify(REPORT);

    const allowed = await Promise.all(
      Array.from({ length: REPORTS_PER_WINDOW }, async () => await handle(beacon(body))),
    );

    expect(allowed.map((response) => response.status)).toEqual(
      Array.from({ length: REPORTS_PER_WINDOW }, () => 204),
    );

    expect((await handle(beacon(body))).status).toBe(429);
    expect((await handle(beacon(body), "198.51.100.4")).status).toBe(204);

    later(60_000);

    expect((await handle(beacon(body))).status).toBe(204);
    expect(logged).toHaveLength(REPORTS_PER_WINDOW + 2);
  });
});
