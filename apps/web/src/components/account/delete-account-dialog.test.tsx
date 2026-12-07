import { ORPCError } from "@orpc/client";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { DeleteAccountDialog } from "./delete-account-dialog";

// What the fake server does with a deletion, and the paths it was asked for.
type FakeServer = { refusal: ORPCError<string, unknown> | null; paths: Array<string> };

// better-auth's client captures `fetch` when it is created, so the fake
// network has to be installed before `auth-client` is imported.
const server = vi.hoisted(() => {
  const state: FakeServer = { refusal: null, paths: [] };

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(new Request(input, init).url);

    state.paths.push(pathname);

    if (pathname.endsWith("/rpc/account/deleteAccount") && state.refusal !== null) {
      return Response.json(
        { json: state.refusal.toJSON(), meta: [] },
        { status: state.refusal.status },
      );
    }

    if (pathname.includes("/rpc/")) {
      return Response.json({ json: null, meta: [] });
    }

    return Response.json(pathname.endsWith("/sign-out") ? { success: true } : null);
  });

  return state;
});

afterEach(() => {
  server.refusal = null;
  server.paths = [];
});

// The dialog navigates home after deleting, so it renders on /account inside a real router.
async function renderOnAccountPage() {
  const rootRoute = createRootRoute();

  const routeTree = rootRoute.addChildren([
    createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <p>Home</p> }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/account",
      component: () => <DeleteAccountDialog username="ada" displayUsername="Ada" />,
    }),
  ]);

  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/account"] }),
  });

  render(<RouterProvider router={router} />);

  fireEvent.click(await screen.findByRole("button", { name: "Delete account" }));
}

function confirmButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Delete my account" });
}

function typeConfirmation(value: string): void {
  fireEvent.input(screen.getByLabelText("Type your username Ada to confirm"), {
    target: { value },
  });
}

test("deleting stays disabled until the username is typed, in any case", async () => {
  await renderOnAccountPage();

  expect(confirmButton().disabled).toBe(true);

  typeConfirmation("grace");

  expect(confirmButton().disabled).toBe(true);

  typeConfirmation("  ADA ");

  expect(confirmButton().disabled).toBe(false);
});

test("closing the dialog clears the typed confirmation", async () => {
  await renderOnAccountPage();

  typeConfirmation("ada");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());

  fireEvent.click(screen.getByRole("button", { name: "Delete account" }));

  expect(
    (await screen.findByLabelText<HTMLInputElement>("Type your username Ada to confirm")).value,
  ).toBe("");
});

test("a deleted account signs out and goes home", async () => {
  await renderOnAccountPage();

  typeConfirmation("ada");
  fireEvent.click(confirmButton());

  expect(await screen.findByText("Home")).toBeTruthy();
  expect(server.paths).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/\/rpc\/account\/deleteAccount$/),
      expect.stringMatching(/\/sign-out$/),
    ]),
  );
});

test("a refused deletion keeps the dialog open", async () => {
  server.refusal = new ORPCError("BAD_REQUEST", { message: "Confirmation does not match" });

  await renderOnAccountPage();

  typeConfirmation("ada");
  fireEvent.click(confirmButton());

  await waitFor(() => expect(server.paths.length).toBeGreaterThan(0));

  await waitFor(() => expect(confirmButton().disabled).toBe(false));

  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(screen.queryByText("Home")).toBeNull();
  expect(server.paths.some((path) => path.endsWith("/sign-out"))).toBe(false);
});
