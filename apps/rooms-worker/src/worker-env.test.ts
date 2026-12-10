import { afterEach, describe, expect, it, vi } from "vitest";

import { checkWorkerEnv, envOnce, misconfigured } from "./worker-env";

// Bindings are objects workerd provides; their contents don't matter to the check.
const BINDINGS = {
  ROOM: {},
  LOBBY: {},
  ROYALTY_ANALYTICS: {},
  INTENT_ANALYTICS: {},
  GAME_ARCHIVE: {},
  GUEST_ROOM_CHAT: "off",
};

describe("checkWorkerEnv", () => {
  it("passes production's origins, a Preview wildcard and a local port, as their list", () => {
    expect(
      checkWorkerEnv({
        ...BINDINGS,
        ALLOWED_ORIGINS:
          "https://funkstyr.me, http://funkstyr.me,https://*-projects-static.acme.workers.dev,http://localhost:4173",
      }),
    ).toEqual({
      ok: true,
      origins: [
        "https://funkstyr.me",
        "http://funkstyr.me",
        "https://*-projects-static.acme.workers.dev",
        "http://localhost:4173",
      ],
    });
  });

  it("takes guest chat on or off, and refuses anything else, naming the var", () => {
    const origins = "https://funkstyr.me";

    expect(
      checkWorkerEnv({ ...BINDINGS, ALLOWED_ORIGINS: origins, GUEST_ROOM_CHAT: "on" }).ok,
    ).toBe(true);

    const typo = checkWorkerEnv({ ...BINDINGS, ALLOWED_ORIGINS: origins, GUEST_ROOM_CHAT: "true" });

    expect(typo.ok ? "" : typo.problem).toMatch(/^GUEST_ROOM_CHAT must be/);
  });

  it("refuses an empty list, naming the var", () => {
    const check = checkWorkerEnv({ ...BINDINGS, ALLOWED_ORIGINS: "" });

    expect(check.ok).toBe(false);
    expect(check.ok ? "" : check.problem).toMatch(/^ALLOWED_ORIGINS must be/);
  });

  it("refuses a mistyped entry: no scheme, a path, or two wildcards", () => {
    const mistyped = [
      "funkstyr.me",
      "https://funkstyr.me/projects",
      "https://*.*.workers.dev",
      "https://funkstyr.me,,",
    ];

    expect(
      mistyped.map((value) => [value, checkWorkerEnv({ ...BINDINGS, ALLOWED_ORIGINS: value }).ok]),
    ).toEqual(mistyped.map((value) => [value, false]));
  });

  it("refuses a missing binding, naming it", () => {
    const check = checkWorkerEnv({
      ROOM: {},
      LOBBY: {},
      ROYALTY_ANALYTICS: {},
      ALLOWED_ORIGINS: "https://funkstyr.me",
      GUEST_ROOM_CHAT: "off",
    });

    expect(check.ok ? "" : check.problem).toMatch(/GAME_ARCHIVE/);
  });

  it("refuses a config without the intent telemetry dataset", () => {
    const { INTENT_ANALYTICS: _left, ...rest } = BINDINGS;
    const check = checkWorkerEnv({ ...rest, ALLOWED_ORIGINS: "https://funkstyr.me" });

    expect(check.ok ? "" : check.problem).toMatch(/INTENT_ANALYTICS/);
  });
});

describe("envOnce", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("checks the first time, logging a wrong env once, and reuses the answer", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const checked = envOnce();

    const first = checked({ ...BINDINGS, ALLOWED_ORIGINS: "" });
    const later = checked({ ...BINDINGS, ALLOWED_ORIGINS: "https://funkstyr.me" });

    expect(later).toBe(first);
    expect(error).toHaveBeenCalledExactlyOnceWith({
      event: "worker_env_invalid",
      problem: expect.stringMatching(/^ALLOWED_ORIGINS must be/),
    });
  });

  it("logs nothing for a valid env", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(envOnce()({ ...BINDINGS, ALLOWED_ORIGINS: "https://funkstyr.me" }).ok).toBe(true);
    expect(error).not.toHaveBeenCalled();
  });
});

describe("misconfigured", () => {
  it("is a 500 saying what to fix", async () => {
    const response = misconfigured("ALLOWED_ORIGINS must be a list");

    expect(response.status).toBe(500);
    expect(await response.text()).toBe("Rooms are misconfigured: ALLOWED_ORIGINS must be a list");
  });
});
