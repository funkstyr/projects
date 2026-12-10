import type { RejectionReason } from "@projects/room-protocol/rejections";

import type { LogFields } from "./log";

// Intent telemetry: one Analytics Engine data point per intent a guest's
// socket sends, applied or rejected, with how long the Room took to answer.
// Bot ticks, vacates and other system intents are not counted. Nothing here
// can stop play: a failed write is logged and dropped.
//
// Data point layout (dataset `room_intent`, schema "v1"; queries rely on it):
//   index1  Room slug
//   blob1   intent kind ("unknown" when the frame didn't decode)
//   blob2   Room kind ("unknown" before the Room is founded)
//   blob3   outcome: applied | rejected
//   blob4   rejection reason ("" when applied)
//   blob5   schema version "v1"
//   double1 latency in ms, from the message arriving to its broadcast or
//           rejection being sent. Workers' clock only moves across I/O, so it
//           counts awaited calls (Play again's RPC) and not CPU time, and
//           never the network: don't compare it with the Bun server's
//           `room.intent.duration` histogram.

const SCHEMA_VERSION = "v1";
const UNKNOWN = "unknown";

// What became of one intent: null when it was applied.
export type IntentOutcome = {
  intentKind: string | null;
  rejection: RejectionReason | null;
};

export type IntentRecord = IntentOutcome & {
  slug: string;
  roomKind: string | null;
  latencyMs: number;
};

export type IntentTally = {
  applied: number;
  rejected: Partial<Record<RejectionReason, number>>;
};

type Sink = Pick<AnalyticsEngineDataset, "writeDataPoint">;

type Log = (event: string, fields: LogFields) => void;

export function intentDataPoint(record: IntentRecord): AnalyticsEngineDataPoint {
  return {
    indexes: [record.slug],
    blobs: [
      record.intentKind ?? UNKNOWN,
      record.roomKind ?? UNKNOWN,
      record.rejection === null ? "applied" : "rejected",
      record.rejection ?? "",
      SCHEMA_VERSION,
    ],
    doubles: [Math.max(0, record.latencyMs)],
  };
}

// Writes each intent's data point and keeps a tally since the object woke
// (for the runtime tests, which can't read Analytics Engine).
export class IntentTelemetry {
  private applied = 0;
  private readonly rejected: Partial<Record<RejectionReason, number>> = {};
  private readonly sink: Sink;
  private readonly log: Log;

  constructor(sink: Sink, log: Log) {
    this.sink = sink;
    this.log = log;
  }

  record(record: IntentRecord): void {
    if (record.rejection === null) {
      this.applied += 1;
    } else {
      this.rejected[record.rejection] = (this.rejected[record.rejection] ?? 0) + 1;
    }

    try {
      this.sink.writeDataPoint(intentDataPoint(record));
    } catch (error) {
      this.log("analytics_write_failed", { slug: record.slug, error: String(error) });
    }
  }

  tally(): IntentTally {
    return { applied: this.applied, rejected: { ...this.rejected } };
  }
}
