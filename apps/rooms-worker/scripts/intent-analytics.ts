// `bun analytics:intents [--days 7] [--report by-intent]`: the rooms-worker's
// intent telemetry from Workers Analytics Engine: the rejection ratio and p95
// latency overall and per intent kind, and the rejections by reason.
import { parseArgs } from "node:util";

import { daysOf, printReport } from "./analytics-sql";
import { cloudflareEnv } from "./cloudflare-env";
import { INTENT_QUERIES, isIntentReport } from "./intent-queries";
import type { IntentReport } from "./intent-queries";

const { values } = parseArgs({
  options: { days: { type: "string", default: "7" }, report: { type: "string" } },
});

const days = daysOf(values.days);
const cf = cloudflareEnv(process.env);

if (!cf.ok) {
  console.error(cf.message);
  process.exit(1);
}

if (days === null) {
  console.error("--days must be a whole number of days, 1 or more.");
  process.exit(1);
}

const asked = values.report;

if (asked !== undefined && !isIntentReport(asked)) {
  console.error(`Unknown report "${asked}". Known: ${Object.keys(INTENT_QUERIES).join(", ")}`);
  process.exit(1);
}

const names: Array<IntentReport> =
  asked === undefined ? Object.keys(INTENT_QUERIES).filter(isIntentReport) : [asked];

for (const name of names) {
  // eslint-disable-next-line no-await-in-loop -- one query at a time keeps the output in order
  await printReport(cf.env, name, INTENT_QUERIES[name](days), days);
}
