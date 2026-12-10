// Intent telemetry reports as Analytics Engine SQL over the `room_intent`
// dataset. Column layout: src/intent-telemetry.ts. Analytics Engine samples
// rows, so every count is SUM(_sample_interval), never COUNT().
//
// Latency (double1) is measured inside the Worker, and Workers' clock only
// moves across I/O: it counts awaited calls (Play again's RPC to the next
// Room), not CPU time or the network. Don't compare it with the Bun server's
// `room.intent.duration` histogram.

type Query = (days: number) => string;

const DATASET = "room_intent";

function where(days: number, ...conditions: Array<string>): string {
  const all = [`timestamp > NOW() - INTERVAL '${days}' DAY`, "blob5 = 'v1'", ...conditions];

  return `FROM ${DATASET} WHERE ${all.join(" AND ")}`;
}

const RATIO_AND_P95 = `SUM(if(blob3 = 'rejected', _sample_interval, 0)) / SUM(_sample_interval) AS rejection_ratio,
       quantileExactWeighted(0.95)(double1, _sample_interval) AS p95_ms,
       SUM(_sample_interval) AS intents`;

export const INTENT_QUERIES = {
  // Every guest intent the Worker answered.
  overall: (days) => `SELECT ${RATIO_AND_P95} ${where(days)}`,

  // The same, per intent kind ("unknown" for frames that didn't decode).
  "by-intent": (days) =>
    `SELECT blob1 AS intent_kind, ${RATIO_AND_P95}
     ${where(days)}
     GROUP BY intent_kind ORDER BY intents DESC`,

  // What the rejections were, per intent kind.
  reasons: (days) =>
    `SELECT blob4 AS reason, blob1 AS intent_kind, SUM(_sample_interval) AS rejections
     ${where(days, "blob3 = 'rejected'")}
     GROUP BY reason, intent_kind ORDER BY rejections DESC`,
} satisfies Record<string, Query>;

export type IntentReport = keyof typeof INTENT_QUERIES;

export function isIntentReport(name: string): name is IntentReport {
  return Object.hasOwn(INTENT_QUERIES, name);
}
