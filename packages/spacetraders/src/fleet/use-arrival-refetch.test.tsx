import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { getMyShipQueryKey } from "@projects/spacetraders-api/query";

import { SHIP_SYMBOL, recordedShip } from "../test/ship-fixtures";
import { useArrivalRefetch } from "./use-arrival-refetch";

const shipKey = getMyShipQueryKey({ path: { shipSymbol: SHIP_SYMBOL } });

function inTransit(arrival: string) {
  const ship = recordedShip();

  return {
    data: {
      ...ship,
      nav: { ...ship.nav, status: "IN_TRANSIT" as const, route: { ...ship.nav.route, arrival } },
    },
  };
}

// No query observes the ship, so each invalidation resolves at once from the cache: the ship
// stays in transit and the hook arms its one retry.
function renderArrival(client: QueryClient) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

  return renderHook(() => useArrivalRefetch(SHIP_SYMBOL), { wrapper });
}

function shipInvalidations(invalidate: { mock: { calls: Array<Array<unknown>> } }): number {
  return invalidate.mock.calls.filter(
    ([filters]) =>
      filters instanceof Object &&
      "queryKey" in filters &&
      JSON.stringify(filters.queryKey) === JSON.stringify(shipKey),
  ).length;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("unmounting before the retry is armed leaves no retry behind", async () => {
  const client = new QueryClient();

  const invalidate = vi.spyOn(client, "invalidateQueries");

  const { result, unmount } = renderArrival(client);

  client.setQueryData(shipKey, inTransit("2026-12-07T10:00:00Z"));

  // Unmounts in the same tick: the retry would be armed after the first refetch's await.
  result.current();
  unmount();

  await vi.advanceTimersByTimeAsync(10_000);

  expect(shipInvalidations(invalidate)).toBe(1);
});

it("a second arrival replaces the pending retry instead of adding one", async () => {
  const client = new QueryClient();

  const invalidate = vi.spyOn(client, "invalidateQueries");

  const { result } = renderArrival(client);

  client.setQueryData(shipKey, inTransit("2026-12-07T10:00:00Z"));
  result.current();
  await vi.advanceTimersByTimeAsync(0);

  client.setQueryData(shipKey, inTransit("2026-12-07T10:05:00Z"));
  result.current();
  await vi.advanceTimersByTimeAsync(10_000);

  // Two arrivals, one retry.
  expect(shipInvalidations(invalidate)).toBe(3);
});
