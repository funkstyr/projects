import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { defaultSessionStore, forgetAccount, forgetAgent } from "../session/session-store";

// A setup file runs in every test file. With `isolate: false` a module is evaluated once per
// worker, so an afterEach registered from a shared helper would cover only the first file.
afterEach(() => {
  cleanup();

  const store = defaultSessionStore();

  for (const agent of store.agents.toArray) {
    forgetAgent(store, agent.id);
  }

  forgetAccount(store);
});
