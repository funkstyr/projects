// `bun analytics:royalty [--days 7] [--kpi pass-rate]`: runs the Royalty play
// KPI queries against Workers Analytics Engine and prints each as a table.
import { parseArgs } from "node:util";

import { daysOf, printReport } from "./analytics-sql";
import { cloudflareEnv } from "./cloudflare-env";
import { isKpiName, ROYALTY_QUERIES } from "./royalty-queries";
import type { KpiName } from "./royalty-queries";

const { values } = parseArgs({
  options: { days: { type: "string", default: "7" }, kpi: { type: "string" } },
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

const asked = values.kpi;

if (asked !== undefined && !isKpiName(asked)) {
  console.error(`Unknown KPI "${asked}". Known: ${Object.keys(ROYALTY_QUERIES).join(", ")}`);
  process.exit(1);
}

const names: Array<KpiName> =
  asked === undefined ? Object.keys(ROYALTY_QUERIES).filter(isKpiName) : [asked];

for (const name of names) {
  // eslint-disable-next-line no-await-in-loop -- one query at a time keeps the output in order
  await printReport(cf.env, name, ROYALTY_QUERIES[name](days), days);
}
