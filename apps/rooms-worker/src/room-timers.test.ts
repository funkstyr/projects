import { describe, expect, it } from "vitest";

import { userId } from "@projects/room-protocol/ids";

import { dueVacates, nextAlarmAt, timerDue } from "./room-timers";

describe("nextAlarmAt", () => {
  it("is null with nothing pending", () => {
    expect(nextAlarmAt({ driverAt: null, refreshAt: null, vacates: [] })).toBeNull();
  });

  it("wakes for whichever timer is first", () => {
    const vacates = [
      { userId: userId.assert("a"), at: 500 },
      { userId: userId.assert("b"), at: 300 },
    ];

    expect(nextAlarmAt({ driverAt: 400, refreshAt: null, vacates })).toBe(300);
    expect(nextAlarmAt({ driverAt: 200, refreshAt: null, vacates })).toBe(200);
    expect(nextAlarmAt({ driverAt: null, refreshAt: null, vacates })).toBe(300);
    expect(nextAlarmAt({ driverAt: 400, refreshAt: 250, vacates })).toBe(250);
    expect(nextAlarmAt({ driverAt: null, refreshAt: 900, vacates: [] })).toBe(900);
  });
});

describe("due timers", () => {
  it("only vacates whose time has come", () => {
    const vacates = [
      { userId: userId.assert("a"), at: 100 },
      { userId: userId.assert("b"), at: 900 },
    ];

    expect(dueVacates(vacates, 100)).toEqual([{ userId: userId.assert("a"), at: 100 }]);
  });

  it("the driver ticks once its time has come", () => {
    expect(timerDue(null, 100)).toBe(false);
    expect(timerDue(150, 100)).toBe(false);
    expect(timerDue(100, 100)).toBe(true);
  });
});
