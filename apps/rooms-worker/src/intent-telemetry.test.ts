import { describe, expect, it } from "vitest";

import { intentDataPoint, IntentTelemetry } from "./intent-telemetry";
import type { IntentRecord } from "./intent-telemetry";

const APPLIED: IntentRecord = {
  slug: "abcd1234",
  roomKind: "tictactoe",
  intentKind: "tictactoe.move",
  rejection: null,
  latencyMs: 3,
};

const REJECTED: IntentRecord = {
  slug: "abcd1234",
  roomKind: "royalty",
  intentKind: "royalty.pass",
  rejection: "not_your_turn",
  latencyMs: 0,
};

type Fake = {
  telemetry: IntentTelemetry;
  points: Array<AnalyticsEngineDataPoint>;
  logged: Array<string>;
};

function fake(fail = false): Fake {
  const points: Array<AnalyticsEngineDataPoint> = [];
  const logged: Array<string> = [];

  const sink = {
    writeDataPoint: (point?: AnalyticsEngineDataPoint) => {
      if (fail) {
        throw new Error("over quota");
      }

      if (point !== undefined) {
        points.push(point);
      }
    },
  };

  const telemetry = new IntentTelemetry(sink, (event) => {
    logged.push(event);
  });

  return { telemetry, points, logged };
}

describe("intentDataPoint", () => {
  it("lays out an applied intent: slug, kinds, outcome, empty reason, schema, latency", () => {
    expect(intentDataPoint(APPLIED)).toEqual({
      indexes: ["abcd1234"],
      blobs: ["tictactoe.move", "tictactoe", "applied", "", "v1"],
      doubles: [3],
    });
  });

  it("carries a rejection's reason", () => {
    expect(intentDataPoint(REJECTED).blobs).toEqual([
      "royalty.pass",
      "royalty",
      "rejected",
      "not_your_turn",
      "v1",
    ]);
  });

  it("names an undecodable intent and an unfounded Room as unknown", () => {
    const point = intentDataPoint({ ...REJECTED, intentKind: null, roomKind: null });

    expect(point.blobs?.slice(0, 2)).toEqual(["unknown", "unknown"]);
  });

  it("never records a negative latency", () => {
    expect(intentDataPoint({ ...APPLIED, latencyMs: -5 }).doubles).toEqual([0]);
  });
});

describe("IntentTelemetry", () => {
  it("writes one data point per intent and tallies the outcomes", () => {
    const { telemetry, points } = fake();

    telemetry.record(APPLIED);
    telemetry.record(REJECTED);
    telemetry.record(REJECTED);

    expect(points).toHaveLength(3);
    expect(telemetry.tally()).toEqual({ applied: 1, rejected: { not_your_turn: 2 } });
  });

  it("logs a failed write and keeps going", () => {
    const { telemetry, logged } = fake(true);

    expect(() => telemetry.record(APPLIED)).not.toThrow();
    expect(logged).toEqual(["analytics_write_failed"]);
    expect(telemetry.tally().applied).toBe(1);
  });
});
