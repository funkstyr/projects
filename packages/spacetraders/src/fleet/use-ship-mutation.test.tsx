import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import {
  getMyAgentQueryKey,
  getMyShipOptions,
  getMyShipQueryKey,
  orbitShipMutation,
  sellCargoMutation,
} from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { SHIP_PATH, SHIP_SYMBOL } from "../test/ship-fixtures";
import { spyFetch } from "../test/spy-fetch";
import { useShipMutation } from "./use-ship-mutation";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

const shipKey = getMyShipQueryKey({ path: { shipSymbol: SHIP_SYMBOL } });

function Status(): ReactElement {
  const { data } = useQuery(myQuery(getMyShipOptions({ path: { shipSymbol: SHIP_SYMBOL } })));

  return <p>{data === undefined ? "loading" : `status ${data.data.nav.status}`}</p>;
}

function Orbit(): ReactElement {
  const { mutate, errorMessage } = useShipMutation(SHIP_SYMBOL, orbitShipMutation());

  const orbit = useCallback(() => mutate({ path: { shipSymbol: SHIP_SYMBOL } }), [mutate]);

  return (
    <>
      <Status />

      <button type="button" onClick={orbit}>
        Orbit
      </button>

      {errorMessage === undefined ? null : <p role="alert">{errorMessage}</p>}
    </>
  );
}

function SellFood(): ReactElement {
  const { mutate, errorMessage } = useShipMutation(SHIP_SYMBOL, sellCargoMutation());

  const sell = useCallback(
    () => mutate({ path: { shipSymbol: SHIP_SYMBOL }, body: { symbol: "FOOD", units: 2 } }),
    [mutate],
  );

  return (
    <>
      <Status />

      <button type="button" onClick={sell}>
        Sell
      </button>

      {errorMessage === undefined ? null : <p role="alert">{errorMessage}</p>}
    </>
  );
}

it("orbit updates nav status without refetch", async () => {
  saveAgent(defaultSessionStore(), agent);

  const spy = spyFetch(fixtureFetch(loadFixture("ship"), loadFixture("orbit")));

  renderSt(<Orbit />, spy.fetch);

  await screen.findByText("status DOCKED");

  fireEvent.click(screen.getByRole("button", { name: "Orbit" }));

  expect(await screen.findByText("status IN_ORBIT")).toBeTruthy();
  expect(spy.count("POST", `${SHIP_PATH}/orbit`)).toBe(1);
  expect(spy.count("GET", SHIP_PATH)).toBe(1);
});

it("sell writes the returned cargo into the ship and the agent's credits", async () => {
  saveAgent(defaultSessionStore(), agent);

  const client = renderSt(
    <SellFood />,
    fixtureFetch(loadFixture("ship-with-food"), loadFixture("sell")),
  );

  await screen.findByText("status DOCKED");

  fireEvent.click(screen.getByRole("button", { name: "Sell" }));

  await waitFor(() => {
    expect(client.getQueryData(getMyAgentQueryKey())).toMatchObject({ data: { credits: 179_262 } });
  });

  expect(client.getQueryData(shipKey)).toMatchObject({
    data: { cargo: { units: 0, inventory: [] }, nav: { status: "DOCKED" } },
  });
});

it("a failed action returns the API message and leaves the ship cached as it was", async () => {
  saveAgent(defaultSessionStore(), agent);

  const client = renderSt(
    <SellFood />,
    fixtureFetch(loadFixture("ship-with-food"), loadFixture("error-not-docked")),
  );

  await screen.findByText("status DOCKED");

  const before = client.getQueryData(shipKey);

  fireEvent.click(screen.getByRole("button", { name: "Sell" }));

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Ship action failed. Ship is not currently docked at X1-DG43-A1.",
  );
  expect(client.getQueryData(shipKey)).toBe(before);
});
