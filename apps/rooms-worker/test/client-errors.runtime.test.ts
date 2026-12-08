import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ORIGIN, startWorker } from "./harness";

const server = startWorker();

beforeAll(() => server.listen());

afterAll(() => server.close());

const post = async (origin: string) =>
  await server.fetch("/client-errors", {
    method: "POST",
    headers: { Origin: origin },
    body: JSON.stringify({ kind: "room-decode", message: "royalty.table: hand must be an array" }),
  });

// The guest site's crash reports go to Workers Logs. The beacon's own cases (size, rate
// limit, shape) are room-server's client-error-beacon tests.
describe("the client error beacon", () => {
  it("accepts a report from an allowed site and refuses one from another", async () => {
    expect((await post(ORIGIN)).status).toBe(204);
    expect((await post("https://evil.example")).status).toBe(403);
  });
});
