import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { ConnectScreen } from "./connect-screen";
import { activeAgent, defaultSessionStore, setAccountToken } from "./session-store";

function spyFetch(...names: Array<string>): typeof fetch & ReturnType<typeof vi.fn> {
  const real = fixtureFetch(...names.map(loadFixture));

  return Object.assign(
    vi.fn((input: Parameters<typeof fetch>[0], init?: RequestInit) => real(input, init)),
    { preconnect: () => undefined },
  );
}

function type(label: RegExp | string, value: string): void {
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
}

it("pasting a valid agent token saves and activates it", async () => {
  renderSt(<ConnectScreen />, spyFetch("status", "my-agent"));

  type("Agent token", "agent-token");
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));

  await waitFor(() => {
    expect(activeAgent(defaultSessionStore())?.id).toBe("PRJ-FX-XDKL258");
  });
  const saved = activeAgent(defaultSessionStore());
  expect(saved?.token).toBe("agent-token");
  expect(saved?.resetDate).toBe("2026-12-06");
});

it("register with account token saves the account and the new agent", async () => {
  const fetchSpy = spyFetch("status", "register");

  renderSt(<ConnectScreen />, fetchSpy);

  type("Account token", "acct-token");
  type("Callsign", "prj-fx-xdkl258");
  fireEvent.click(screen.getByRole("button", { name: "Register" }));

  await waitFor(() => {
    expect(activeAgent(defaultSessionStore())?.id).toBe("PRJ-FX-XDKL258");
  });
  expect(defaultSessionStore().account.get("account")?.token).toBe("acct-token");

  const call = fetchSpy.mock.calls.find(([input]) =>
    String(input instanceof Request ? input.url : input).endsWith("/register"),
  );

  const request = call?.[0];

  expect(request instanceof Request && request.headers.get("Authorization")).toBe(
    "Bearer acct-token",
  );
});

it("a 401 token shows 'That token was not accepted' and saves nothing", async () => {
  renderSt(<ConnectScreen />, spyFetch("status", "error-401"));

  type("Agent token", "bad");
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));

  expect(await screen.findByText("That token was not accepted")).toBeTruthy();
  expect(defaultSessionStore().agents.toArray).toEqual([]);
});

it("callsign outside 3-14 chars is refused before any request", () => {
  const fetchSpy = spyFetch("status", "register");

  renderSt(<ConnectScreen />, fetchSpy);
  fetchSpy.mockClear();

  type("Account token", "acct-token");
  type("Callsign", "ab");
  fireEvent.click(screen.getByRole("button", { name: "Register" }));

  expect(screen.getByText(/3 to 14 characters/)).toBeTruthy();
  expect(fetchSpy).not.toHaveBeenCalled();
});

it("prefills a stored account token and Forget clears it", () => {
  setAccountToken(defaultSessionStore(), "stored");

  renderSt(<ConnectScreen />, spyFetch("status"));

  const input = screen.getByLabelText("Account token");
  expect(input instanceof HTMLInputElement && input.value).toBe("stored");

  fireEvent.click(screen.getByRole("button", { name: "Forget account token" }));

  expect(defaultSessionStore().account.get("account")).toBeUndefined();
});
