import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { authClient } from "@/lib/auth-client";

import UserMenu from "./user-menu";

// The menu's code loads on the first press; under a busy test run that import can take seconds.
const MENU_LOADED = { timeout: 4000 };

// Who the fake server says is signed in: nobody, while `name` is null.
type FakeSession = { name: string | null };

// better-auth's client captures `fetch` when it is created, so the fake
// network has to be installed before `auth-client` is imported.
const network = vi.hoisted(() => {
  const state: FakeSession = { name: null };

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(new Request(input, init).url);

    if (!url.pathname.endsWith("/get-session") || state.name === null) {
      return Response.json(null);
    }

    return Response.json({
      session: { id: "s1", userId: "u1", token: "t", expiresAt: "2999-01-01T00:00:00.000Z" },
      user: { id: "u1", name: state.name, email: "ada@example.test" },
    });
  });

  return state;
});

// The menu links to /login and /account, so it renders inside a router. The session store is a
// module singleton: signal it once this test's reader has mounted, so it asks the fake server.
async function renderMenu() {
  const router = createRouter({
    routeTree: createRootRoute({ component: UserMenu }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  render(<RouterProvider router={router} />);

  await vi.waitFor(() => expect(router.state.status).toBe("idle"));
  authClient.$store.notify("$sessionSignal");

  return router;
}

test("signed out, the header offers Sign In", async () => {
  network.name = null;

  await renderMenu();

  expect(await screen.findByRole("link", { name: "Sign In" })).toBeTruthy();
});

test("signed in, the menu button is named for the user and shows their initials", async () => {
  network.name = "Ada Lovelace";

  await renderMenu();

  const button = await screen.findByRole("button", { name: "Account menu for Ada Lovelace" });

  expect(button.textContent).toBe("ALAda Lovelace");
  expect(screen.getByText("AL").className).toContain("sm:hidden");
});

test("the menu's Account item goes to the Account page", async () => {
  network.name = "Ada Lovelace";

  const router = await renderMenu();

  fireEvent.click(await screen.findByRole("button", { name: "Account menu for Ada Lovelace" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Account" }, MENU_LOADED));

  await vi.waitFor(() => expect(router.state.location.pathname).toBe("/account"));
});

test("Sign out signs out and goes home", async () => {
  network.name = "Ada Lovelace";

  const router = await renderMenu();

  fireEvent.click(await screen.findByRole("button", { name: "Account menu for Ada Lovelace" }));
  network.name = null;
  fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }, MENU_LOADED));

  expect(await screen.findByRole("link", { name: "Sign In" })).toBeTruthy();
  expect(router.state.location.pathname).toBe("/");
});
