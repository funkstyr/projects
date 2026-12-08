import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { defaultKnownSystems } from "../galaxy/known-systems";
import { defaultPriceBook } from "../market/price-book";
import { defaultSessionStore, forgetAccount, forgetAgent } from "../session/session-store";
import { defaultSurveyStore } from "../survey/survey-store";

// A setup file runs in every test file. With `isolate: false` a module is evaluated once per
// worker, so an afterEach registered from a shared helper would cover only the first file.
afterEach(() => {
  cleanup();

  const store = defaultSessionStore();

  for (const agent of store.agents.toArray) {
    forgetAgent(store, agent.id);
  }

  forgetAccount(store);

  const book = defaultPriceBook();

  for (const row of book.prices.toArray) {
    book.prices.delete(row.id);
  }

  const { systems } = defaultKnownSystems();
  const known = systems.toArray.map((row) => row.id);

  if (known.length > 0) {
    systems.delete(known);
  }

  const { surveys } = defaultSurveyStore();
  const ids = surveys.toArray.map((row) => row.id);

  if (ids.length > 0) {
    surveys.delete(ids);
  }
});
