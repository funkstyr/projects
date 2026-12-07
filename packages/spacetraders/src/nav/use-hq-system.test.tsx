import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { useHqSystem } from "./use-hq-system";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

function HqSystem() {
  return <p>{useHqSystem() ?? "unknown"}</p>;
}

it("is the system of the agent's headquarters once /my/agent answers", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<HqSystem />, fixtureFetch(loadFixture("my-agent")));

  expect(screen.getByText("unknown")).toBeTruthy();
  expect(await screen.findByText("X1-DG43")).toBeTruthy();
});
