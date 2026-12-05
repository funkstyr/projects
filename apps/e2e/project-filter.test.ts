import { describe, expect, test } from "bun:test";

import { projectFilter } from "./project-filter";

const PROJECTS = ["chromium", "phone", "rooms", "web"];

describe("projectFilter", () => {
  test("runs every project when E2E_PROJECTS is unset or empty", () => {
    for (const value of [undefined, ""]) {
      const runs = projectFilter(value, PROJECTS);

      expect(PROJECTS.every((name) => runs(name))).toBe(true);
    }
  });

  test("runs only the listed projects", () => {
    const runs = projectFilter("rooms,web", PROJECTS);

    expect(runs("rooms")).toBe(true);
    expect(runs("chromium", "web")).toBe(true);
    expect(runs("chromium", "phone")).toBe(false);
  });

  // A typo or a project missing from playwright.config.ts would otherwise
  // run nothing, and CI's e2e check would pass.
  test("throws on a name that matches no project, naming it", () => {
    expect(() => projectFilter("chromium,phon", PROJECTS)).toThrow(
      'E2E_PROJECTS names "phon", which matches no project (chromium, phone, rooms, web)',
    );
  });
});
