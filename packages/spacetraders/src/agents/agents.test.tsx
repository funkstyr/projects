import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Agent } from "@projects/spacetraders-api/query";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { spyFetch } from "../test/spy-fetch";
import { AgentScreen } from "./agent-screen";
import { AgentsScreen } from "./agents-screen";
import { LeaderboardChart } from "./leaderboard-chart";

const TOTAL = 139;

const page2Agent: Agent = {
  symbol: "PAGE2-AGENT",
  headquarters: "X1-P2-A1",
  credits: 42,
  startingFaction: "VOID",
  shipCount: 7,
};

const page2: Fixture = [
  {
    method: "GET",
    path: "/agents?page=2&limit=20",
    status: 200,
    body: { data: [page2Agent], meta: { total: TOTAL, page: 2, limit: 20 } },
  },
];

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

function firstColumn(): Array<string> {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

describe("AgentsScreen", () => {
  it("shows page 1 and requests page 2 on Next", async () => {
    const spy = spyFetch(fixtureFetch(loadFixture("status"), loadFixture("agents-page-1"), page2));

    renderSt(<AgentsScreen />, spy.fetch);

    await screen.findByText("7YLER");

    expect(button("Previous").disabled).toBe(true);
    expect(firstColumn()).toHaveLength(20);

    fireEvent.click(button("Next"));

    await screen.findByText("PAGE2-AGENT");

    expect(spy.count("GET", "/agents")).toBe(2);
    expect(button("Next").disabled).toBe(false);
    expect(button("Previous").disabled).toBe(false);
    expect(screen.getByRole("link", { name: "PAGE2-AGENT" }).getAttribute("href")).toBe(
      "/spacetraders/agents/PAGE2-AGENT",
    );
  });

  it("disables Previous and Next while the next page loads", async () => {
    // Page 2 never answers: the table keeps page 1 as placeholder data.
    const inner = fixtureFetch(loadFixture("status"), loadFixture("agents-page-1"));

    const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> =>
      new Request(input, init).url.includes("page=2")
        ? new Promise<Response>(() => {})
        : inner(input, init);

    renderSt(<AgentsScreen />, Object.assign(handler, { preconnect: () => undefined }));

    await screen.findByText("7YLER");

    fireEvent.click(button("Next"));

    expect(await screen.findByText("Page 2")).toBeTruthy();
    expect(screen.getByText("7YLER")).toBeTruthy();
    expect(button("Next").disabled).toBe(true);
    expect(button("Previous").disabled).toBe(true);
  });

  it("a failed page shows the generic error and Retry", async () => {
    const failing: Fixture = [
      {
        method: "GET",
        path: "/agents?page=1&limit=20",
        status: 500,
        body: { error: { code: 500, message: "Internal error" } },
      },
    ];

    renderSt(<AgentsScreen />, fixtureFetch(loadFixture("status"), failing));

    const alert = await screen.findByRole("alert");

    expect(within(alert).getByText("Could not load the agents.")).toBeTruthy();
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("disables Next on the last page", async () => {
    const last: Fixture = [
      {
        method: "GET",
        path: "/agents?page=1&limit=20",
        status: 200,
        body: { data: [page2Agent], meta: { total: 20, page: 1, limit: 20 } },
      },
    ];

    renderSt(<AgentsScreen />, fixtureFetch(loadFixture("status"), last));

    await screen.findByText("PAGE2-AGENT");

    expect(button("Next").disabled).toBe(true);
  });

  it("leaderboard chart reads the status leaderboards (no /agents paging)", async () => {
    const spy = spyFetch(fixtureFetch(loadFixture("status")));

    renderSt(<LeaderboardChart />, spy.fetch);

    await screen.findByRole("img", { name: "Most credits" });
    await screen.findByText("TIPTAP: 98,726,229");

    expect(spy.count("GET", "/agents")).toBe(0);
  });
});

describe("AgentScreen", () => {
  it("shows the agent and says when it is yours", async () => {
    saveAgent(defaultSessionStore(), {
      id: "PRJ-FX-XDKL258",
      token: "t",
      resetDate: "2026-12-06",
      wiped: false,
    });

    renderSt(<AgentScreen agentSymbol="PRJ-FX-XDKL258" />, fixtureFetch(loadFixture("agent")));

    await screen.findByText("176,457");

    expect(screen.getByText("COSMIC")).toBeTruthy();
    expect(screen.getByRole("link", { name: "X1-DG43-A1" }).getAttribute("href")).toBe(
      "/spacetraders/systems/X1-DG43/X1-DG43-A1",
    );
    await screen.findByText("This is your active agent");
  });
});

describe("AgentScreen errors", () => {
  it("a missing agent fails with the API message, silently for the host's toast", async () => {
    const missing: Fixture = [
      {
        method: "GET",
        path: "/agents/NOPE",
        status: 404,
        body: { error: { code: 404, message: "Agent NOPE not found." } },
      },
    ];

    const client = renderSt(<AgentScreen agentSymbol="NOPE" />, fixtureFetch(missing));

    expect(await screen.findByText("No agent named NOPE")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();

    const queries = client.getQueryCache().getAll();
    const error = queries[0]?.state.error;

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe("Agent NOPE not found.");
    expect(queries.every((query) => query.meta?.["silent"] === true)).toBe(true);
  });

  it("another failure shows the generic error and Retry", async () => {
    const broken: Fixture = [
      {
        method: "GET",
        path: "/agents/BROKEN",
        status: 500,
        body: { error: { code: 500, message: "Internal error" } },
      },
    ];

    renderSt(<AgentScreen agentSymbol="BROKEN" />, fixtureFetch(broken), { retryDelay: 0 });

    const alert = await screen.findByRole("alert");

    expect(within(alert).getByText("Could not load BROKEN.")).toBeTruthy();
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
  });
});
