import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { Navigate } from "../nav/link-contexts";
import { OverviewScreen } from "../overview/overview-screen";
import {
  activeAgent,
  clearActive,
  defaultSessionStore,
  saveAgent,
  setAccountToken,
} from "../session/session-store";
import type { AgentRow } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { spyFetch } from "../test/spy-fetch";
import { AccountScreen } from "./account-screen";

// The status fixture's reset date is 2026-12-06.
const first: AgentRow = {
  id: "AGENT-ONE",
  token: "tok-one",
  resetDate: "2026-12-06",
  wiped: false,
};

const second: AgentRow = { ...first, id: "AGENT-TWO", token: "tok-two" };
const stale: AgentRow = { ...first, id: "AGENT-OLD", resetDate: "2026-11-29" };

function seed(...rows: Array<AgentRow>): void {
  const store = defaultSessionStore();

  for (const agent of rows) {
    saveAgent(store, agent);
  }
}

function row(symbol: string): HTMLElement {
  return screen.getByRole("listitem", { name: symbol });
}

function renderAccount(navigate: Navigate = vi.fn<Navigate>()): void {
  renderSt(<AccountScreen />, fixtureFetch(loadFixture("status"), loadFixture("my-agent")), {
    navigate,
  });
}

it("lists every saved agent with its reset date, the active one marked", () => {
  seed(second, first);

  renderAccount();

  expect(within(row("AGENT-ONE")).getByText("Active")).toBeTruthy();
  expect(within(row("AGENT-ONE")).getByText("Reset 2026-12-06")).toBeTruthy();
  expect(within(row("AGENT-TWO")).queryByText("Active")).toBeNull();
});

it("marks agents wiped by a flag or by the server's newer reset", async () => {
  seed({ ...second, wiped: true }, stale, first);

  renderAccount();

  expect(within(row("AGENT-TWO")).getByText("Wiped")).toBeTruthy();
  expect(await within(row("AGENT-OLD")).findByText("Wiped")).toBeTruthy();
  expect(within(row("AGENT-ONE")).queryByText("Wiped")).toBeNull();
});

it("offers Switch only on saved agents neither active nor wiped", async () => {
  seed({ ...second, wiped: true }, stale, { ...second, id: "AGENT-THREE" }, first);

  renderAccount();

  // The server's reset date (2026-12-06) wipes AGENT-OLD once the status answers.
  expect(await within(row("AGENT-OLD")).findByText("Wiped")).toBeTruthy();
  expect(within(row("AGENT-OLD")).queryByRole("button", { name: /Switch/ })).toBeNull();

  expect(
    within(row("AGENT-THREE")).getByRole("button", { name: "Switch to AGENT-THREE" }),
  ).toBeTruthy();
  expect(within(row("AGENT-ONE")).queryByRole("button", { name: /Switch/ })).toBeNull();
  expect(within(row("AGENT-TWO")).queryByRole("button", { name: /Switch/ })).toBeNull();
});

it("Switch makes the agent active and opens the overview", () => {
  seed(second, first);

  const navigate = vi.fn<Navigate>();

  renderAccount(navigate);

  fireEvent.click(screen.getByRole("button", { name: "Switch to AGENT-TWO" }));

  expect(activeAgent(defaultSessionStore())?.id).toBe("AGENT-TWO");
  expect(navigate).toHaveBeenCalledWith("/spacetraders");
});

it("Forget asks first, then removes the agent's token from the browser", async () => {
  seed(second, first);

  renderAccount();

  fireEvent.click(screen.getByRole("button", { name: "Forget AGENT-TWO" }));

  expect(
    await screen.findByText("Forget agent AGENT-TWO? Its token is removed from this browser."),
  ).toBeTruthy();
  expect(defaultSessionStore().agents.get("AGENT-TWO")).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: "Forget agent" }));

  await waitFor(() => {
    expect(defaultSessionStore().agents.get("AGENT-TWO")).toBeUndefined();
  });

  expect(activeAgent(defaultSessionStore())?.id).toBe("AGENT-ONE");
});

it("forgetting the active agent leaves none active", async () => {
  seed(first);

  renderAccount();

  fireEvent.click(screen.getByRole("button", { name: "Forget AGENT-ONE" }));
  fireEvent.click(await screen.findByRole("button", { name: "Forget agent" }));

  await waitFor(() => {
    expect(defaultSessionStore().agents.toArray).toEqual([]);
  });

  expect(activeAgent(defaultSessionStore())).toBeUndefined();
});

it("Disconnect clears the active agent and keeps it saved to switch back to", async () => {
  seed(first);

  renderAccount();

  fireEvent.click(screen.getByRole("button", { name: "Disconnect AGENT-ONE" }));

  expect(activeAgent(defaultSessionStore())).toBeUndefined();
  expect(await screen.findByRole("button", { name: "Switch to AGENT-ONE" })).toBeTruthy();
});

it("adding another agent saves it as active and opens the overview", async () => {
  seed(second);

  const navigate = vi.fn<Navigate>();

  renderAccount(navigate);

  fireEvent.input(screen.getByLabelText("Agent token"), { target: { value: "agent-token" } });
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));

  await waitFor(() => {
    expect(navigate).toHaveBeenCalledWith("/spacetraders");
  });

  expect(activeAgent(defaultSessionStore())?.id).toBe("PRJ-FX-XDKL258");
  expect(defaultSessionStore().agents.get("AGENT-TWO")).toBeDefined();
});

it("says an account token is saved, showing only its last 4 characters and no field", () => {
  setAccountToken(defaultSessionStore(), "secret-account-token-wxyz");

  renderAccount();

  expect(screen.getByText("Using the saved account token (ends in …wxyz).")).toBeTruthy();
  expect(screen.queryByLabelText("Account token")).toBeNull();
  expect(document.body.innerHTML).not.toContain("secret-account");
});

it("asks for an account token when none is saved", () => {
  renderAccount();

  expect(screen.getByLabelText("Account token")).toBeTruthy();
});

// /my/agent answers for whichever agent's token asks; everything else from the fixtures.
function perTokenFetch(): typeof fetch {
  const fixtures = fixtureFetch(loadFixture("status"), loadFixture("contracts"));

  const symbols = new Map([
    ["tok-one", "AGENT-ONE"],
    ["agent-token", "AGENT-NEW"],
  ]);

  return Object.assign(
    (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
      const request = new Request(input, init);

      if (!request.url.endsWith("/my/agent")) {
        return fixtures(input, init);
      }

      const token = request.headers.get("authorization")?.replace("Bearer ", "") ?? "";
      const symbol = symbols.get(token) ?? "UNKNOWN";

      return Promise.resolve(
        Response.json({
          data: {
            accountId: "a",
            symbol,
            headquarters: "X1-DG43-A1",
            credits: 1,
            startingFaction: "COSMIC",
            shipCount: 1,
          },
        }),
      );
    },
    { preconnect: () => undefined },
  );
}

it("adding an agent drops the previous agent's cached data", async () => {
  seed(first);

  renderSt(
    <>
      <AccountScreen />

      <OverviewScreen />
    </>,
    perTokenFetch(),
  );

  expect(await screen.findByRole("heading", { name: "AGENT-ONE", level: 1 })).toBeTruthy();

  fireEvent.input(screen.getByLabelText("Agent token"), { target: { value: "agent-token" } });
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));

  expect(
    await screen.findByRole("heading", { name: "AGENT-NEW", level: 1 }, { timeout: 5000 }),
  ).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "AGENT-ONE", level: 1 })).toBeNull();
});

it("asks nothing of /my/* when no agent is active", async () => {
  seed({ ...first, wiped: true }, second);
  clearActive(defaultSessionStore());

  const spy = spyFetch(fixtureFetch(loadFixture("status"), loadFixture("my-agent")));

  renderSt(<AccountScreen />, spy.fetch);

  await waitFor(() => {
    expect(spy.count("GET", "/")).toBe(1);
  });

  expect(spy.count("GET", "/my/agent")).toBe(0);
});
