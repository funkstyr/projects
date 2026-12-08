import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ORIGIN, startWorker } from "./harness";

// A Worker deployed with no allowed origins (a Preview deployed without its `--var`) would
// refuse every page. It says it's misconfigured instead, and logs which var is wrong.
describe("a Worker with an empty ALLOWED_ORIGINS", () => {
  const server = startWorker({ ALLOWED_ORIGINS: "" });

  beforeAll(() => server.listen());

  afterAll(() => server.close());

  it("answers 500 naming the var, and logs an error line naming it", async () => {
    const response = await server.fetch("/lobby?kind=royalty", { headers: { Origin: ORIGIN } });

    expect(response.status).toBe(500);
    expect(await response.text()).toContain("ALLOWED_ORIGINS");

    const errors = server.getLogs().filter((log) => log.level === "error");

    expect(errors.map((log) => log.message).join("\n")).toMatch(
      /worker_env_invalid.*ALLOWED_ORIGINS/s,
    );
  });
});
