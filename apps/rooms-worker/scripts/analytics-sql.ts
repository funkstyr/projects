import { type } from "arktype";

import type { CloudflareEnv } from "./cloudflare-env";

// What the analytics CLIs share: the `--days` window and running one report
// against the Workers Analytics Engine SQL API, printed as a table.

const sqlAnswer = type({ "data?": type("Record<string, string | number>").array() });

// `--days` as a whole number of days, 1 or more; null if it isn't one.
export function daysOf(value: string): number | null {
  const days = Number.parseInt(value, 10);

  return Number.isInteger(days) && days >= 1 && String(days) === value.trim() ? days : null;
}

export async function printReport(
  cf: CloudflareEnv,
  name: string,
  sql: string,
  days: number,
): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${cf.accountId}/analytics_engine/sql`;

  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cf.token}` },
    body: `${sql} FORMAT JSON`,
  });

  console.log(`\n${name} (last ${days} days)`);

  if (!response.ok) {
    console.error(`  ${response.status}: ${await response.text()}`);

    return;
  }

  const answer = sqlAnswer(await response.json());

  if (answer instanceof type.errors) {
    console.error(`  unexpected answer: ${answer.summary}`);

    return;
  }

  console.table(answer.data ?? []);
}
