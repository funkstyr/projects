import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import { useAllPages } from "./use-all-pages";

const TOTAL = 45;

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function wrapper({ children }: { children: ReactNode }): ReactNode {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

it("useAllPages fetches every page in order", async () => {
  const asked: Array<string> = [];

  const fetchPage = (page: number, limit: number) => {
    asked.push(`${page}/${limit}`);

    const first = (page - 1) * limit;
    const data = Array.from({ length: Math.min(limit, TOTAL - first) }, (_, i) => first + i);

    return Promise.resolve({ data, meta: { total: TOTAL, page, limit } });
  };

  const { result } = renderHook(() => useAllPages(fetchPage, ["numbers"]), { wrapper });

  await waitFor(() => {
    expect(result.current.data).toHaveLength(TOTAL);
  });

  expect(asked).toEqual(["1/20", "2/20", "3/20"]);
  expect(result.current.data).toEqual(Array.from({ length: TOTAL }, (_, i) => i));
});

it("useAllPages queries are silent: each screen shows its own error", async () => {
  const { result } = renderHook(
    () => useAllPages(() => Promise.reject(new Error("down")), ["failing"]),
    { wrapper },
  );

  await waitFor(() => {
    expect(result.current.isError).toBe(true);
  });

  expect(client.getQueryCache().find({ queryKey: ["failing"] })?.meta).toEqual({ silent: true });
});
