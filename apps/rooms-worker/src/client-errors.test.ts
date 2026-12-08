import { afterEach, describe, expect, it, vi } from "vitest";

import { workerClientErrors } from "./client-errors";

const ORIGIN = "https://funkstyr.me";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("workerClientErrors", () => {
  it("logs an allowed site's report as one client_error line", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const beacon = workerClientErrors([ORIGIN]);

    const response = await beacon(
      new Request("https://rooms.example/client-errors", {
        method: "POST",
        headers: { Origin: ORIGIN },
        body: JSON.stringify({ kind: "error", message: "boom", url: `${ORIGIN}/projects/` }),
      }),
      "203.0.113.9",
    );

    expect(response.status).toBe(204);
    expect(error).toHaveBeenCalledExactlyOnceWith({
      event: "client_error",
      kind: "error",
      message: "boom",
      url: `${ORIGIN}/projects/`,
      stack: null,
    });
  });

  it("logs a stack when there is one, and a missing page as null", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const beacon = workerClientErrors([ORIGIN]);

    await beacon(
      new Request("https://rooms.example/client-errors", {
        method: "POST",
        headers: { Origin: ORIGIN },
        body: JSON.stringify({
          kind: "boundary",
          message: "boom",
          stack: "Error: boom\n    at Seat",
        }),
      }),
      "203.0.113.9",
    );

    expect(error).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ url: null, stack: "Error: boom\n    at Seat" }),
    );
  });
});
