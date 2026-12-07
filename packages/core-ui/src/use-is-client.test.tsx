import { renderToString } from "react-dom/server";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { useIsClient } from "./use-is-client";

afterEach(cleanup);

function Probe() {
  return <span>{useIsClient() ? "client" : "server"}</span>;
}

test("it's false while rendering on the server", () => {
  expect(renderToString(<Probe />)).toContain("server");
});

test("it's true on a client render", () => {
  const { result } = renderHook(() => useIsClient());

  expect(result.current).toBe(true);
});
