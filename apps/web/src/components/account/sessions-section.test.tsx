import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { SessionsSection } from "./sessions-section";

type Session = {
  id: string;
  browser: string;
  os: string;
  device: string;
  ipAddress: string | null;
  lastActiveAt: string;
  isCurrent: boolean;
};

const here: Session = {
  id: "s1",
  browser: "Chrome",
  os: "Windows",
  device: "Desktop",
  ipAddress: "127.0.0.1",
  lastActiveAt: new Date().toISOString(),
  isCurrent: true,
};

const phone: Session = {
  id: "s2",
  browser: "Safari",
  os: "iOS",
  device: "Mobile",
  ipAddress: null,
  lastActiveAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
  isCurrent: false,
};

// Stands in for apps/server's account procedures over oRPC.
let sessions: Array<Session>;

beforeEach(() => {
  sessions = [here, phone];

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(new Request(input, init).url);

    if (pathname.endsWith("/account/revokeOtherSessions")) {
      sessions = sessions.filter((s) => s.isCurrent);

      return Response.json({ json: { ok: true }, meta: [] });
    }

    return Response.json({ json: sessions, meta: [] });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("lists this device and the others under a Sessions heading", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionsSection />
    </QueryClientProvider>,
  );

  expect(screen.getByRole("heading", { level: 2, name: "Sessions" })).toBeTruthy();
  expect(await screen.findByText("Safari on iOS")).toBeTruthy();
  expect(screen.getByText("Current")).toBeTruthy();
  expect(screen.getByText("3 days ago", { exact: false })).toBeTruthy();
});

test("Sign out everywhere else leaves only this device", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionsSection />
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Sign out everywhere else" }));

  await vi.waitFor(() => expect(screen.queryByText("Safari on iOS")).toBeNull());
  expect(screen.getByText("Chrome on Windows")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Sign out everywhere else" })).toBeNull();
});
