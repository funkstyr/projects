import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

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
