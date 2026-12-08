import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { installErrorReporter } from "./client-error-reporter";
import { CrashProbe, ErrorScreen } from "./error-screen";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("ErrorScreen", () => {
  it("says something went wrong, reports the error once and reloads on request", () => {
    const sent: Array<unknown> = [];

    const uninstall = installErrorReporter({
      endpoint: "https://api.example/client-errors",
      send: (_to, body) => sent.push(JSON.parse(body)),
    });

    const reload = vi.fn<() => void>();

    render(<ErrorScreen error={new Error("Seat has no player")} reload={reload} />);

    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Reload" }));

    expect(reload).toHaveBeenCalledOnce();
    expect(sent).toEqual([
      expect.objectContaining({ kind: "boundary", message: "Seat has no player" }),
    ]);

    uninstall();
  });
});

describe("CrashProbe", () => {
  it("throws while rendering only when the page has ?crash-test", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<CrashProbe />)).not.toThrow();

    window.history.replaceState(null, "", "/?crash-test");

    expect(() => render(<CrashProbe />)).toThrow("crash-test");
  });
});
