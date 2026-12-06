import { render } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { authClient } from "./auth-client";

// No server: every session query is answered with no session.
vi.hoisted(() => {
  vi.stubGlobal("fetch", async () => Response.json(null));
});

function SessionName() {
  const session = authClient.useSession();

  return <p>{session.data?.user.name ?? "Signed out"}</p>;
}

// Every `storage` listener the window drops, in order.
const removedStorageListeners: Array<EventListenerOrEventListenerObject> = [];

const removeEventListener = window.removeEventListener.bind(window);

window.removeEventListener = (
  type: string,
  listener: EventListenerOrEventListenerObject,
  options?: boolean | EventListenerOptions,
) => {
  if (type === "storage") {
    removedStorageListeners.push(listener);
  }

  removeEventListener(type, listener, options);
};

// The session store's `storage` listener is removed by nanostores' unmount timer, about a
// second after the last subscriber leaves. Left pending, it fires after jsdom has torn the
// window down and fails the run with "target.removeEventListener is not a function" (#297).
test("a test that mounts the session", () => {
  render(<SessionName />);

  expect(removedStorageListeners).toEqual([]);
});

test("has its storage listener removed before the next test starts", () => {
  expect(removedStorageListeners).toHaveLength(1);
});
