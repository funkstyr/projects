import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { SessionGate } from "./session-gate";
import { defaultSessionStore, saveAgent } from "./session-store";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

it("no agent shows the connect screen", () => {
  renderSt(<SessionGate>inside</SessionGate>, fixtureFetch(loadFixture("status")));

  expect(screen.getByRole("button", { name: "Connect" })).toBeTruthy();
  expect(screen.queryByText("inside")).toBeNull();
});

it("a wiped agent shows the wiped notice with a register button", async () => {
  saveAgent(defaultSessionStore(), { ...agent, resetDate: "2026-11-29" });

  renderSt(
    <SessionGate>inside</SessionGate>,
    fixtureFetch(loadFixture("status"), loadFixture("my-agent")),
  );

  expect(
    await screen.findByText("Your agent PRJ-FX-XDKL258 was wiped in the 2026-12-06 reset."),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Register a new agent" })).toBeTruthy();
});

it("an active agent renders the children", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <SessionGate>inside</SessionGate>,
    fixtureFetch(loadFixture("status"), loadFixture("my-agent")),
  );

  expect(await screen.findByText("inside")).toBeTruthy();
});

it("a mid-session 401 shows the wiped notice and asks /my/agent once", async () => {
  saveAgent(defaultSessionStore(), agent);

  const real = fixtureFetch(loadFixture("status"), loadFixture("error-401"));

  const spy = Object.assign(
    vi.fn((input: Parameters<typeof fetch>[0], init?: RequestInit) => real(input, init)),
    { preconnect: () => undefined },
  );

  // retryDelay 0: a retry, if the 401 guard let one through, lands within a few ticks.
  renderSt(<SessionGate>inside</SessionGate>, spy, { retryDelay: 0 });

  expect(await screen.findByText(/Your agent PRJ-FX-XDKL258 was wiped/)).toBeTruthy();

  for (let tick = 0; tick < 5; tick += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- each tick lets a pending retry run
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  }

  const myAgentCalls = spy.mock.calls.filter(([input]) =>
    new Request(input).url.endsWith("/my/agent"),
  );

  expect(myAgentCalls).toHaveLength(1);
  expect(screen.queryByText("inside")).toBeNull();
});
