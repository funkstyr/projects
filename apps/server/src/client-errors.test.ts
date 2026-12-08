import { afterEach, describe, expect, it, vi } from "vitest";

import { logClientError } from "./client-errors";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("logClientError", () => {
  it("writes one structured line naming the kind, message and page", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    logClientError({
      kind: "room-decode",
      message: "tictactoe.state_snapshot: board must be an array",
      url: "https://play.example/tic-tac-toe/m/abcd",
    });

    expect(error).toHaveBeenCalledExactlyOnceWith({
      event: "client_error",
      kind: "room-decode",
      message: "tictactoe.state_snapshot: board must be an array",
      url: "https://play.example/tic-tac-toe/m/abcd",
      stack: null,
    });
  });
});
