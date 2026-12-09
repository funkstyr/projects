import type { Client, InArgs, InStatement, Transaction, TransactionMode } from "@libsql/client";

import type { SimScheduler } from "./_sim-scheduler";

// Patches the temp database's libsql client so every call the actor makes
// waits at the scheduler's gate first: a query (`execute`, `batch`) or a
// whole transaction. A transaction then runs to its end ungated, as one call,
// so no other call ever meets its write lock. Transactions open on `raw`, a
// second client on the same file left as it is.
export function gateClient(client: Client, raw: Client, scheduler: SimScheduler): Client {
  const execute = client.execute.bind(client);
  const batch = client.batch.bind(client);

  client.execute = async (stmt: InStatement | string, args?: InArgs) => {
    const statement = stmt instanceof Object ? stmt : { sql: stmt, args: args ?? [] };

    await scheduler.gate(labelOf(statement.sql));

    return scheduler.track(execute(statement));
  };

  client.batch = async (stmts: Array<InStatement>, mode?: TransactionMode) => {
    await scheduler.gate("batch");

    return scheduler.track(batch(stmts, mode));
  };

  // "write" is libsql's own default when no mode is given.
  const transaction = async (mode: TransactionMode = "write") => {
    await scheduler.gate("transaction");

    return trackTransaction(await scheduler.track(raw.transaction(mode)), scheduler);
  };

  return Object.assign(client, { transaction });
}

// The transaction's own calls, counted as running so the run isn't taken as
// settled in the middle of one.
function trackTransaction(tx: Transaction, scheduler: SimScheduler): Transaction {
  const execute = tx.execute.bind(tx);
  const commit = tx.commit.bind(tx);
  const rollback = tx.rollback.bind(tx);

  tx.execute = (stmt: InStatement) => scheduler.track(execute(stmt));
  tx.commit = () => scheduler.track(commit());
  tx.rollback = () => scheduler.track(rollback());

  return tx;
}

// "update room_member", "select room_event": enough of a call to follow a
// failing run's trace.
function labelOf(sql: string): string {
  const verb = /^\s*(\w+)/.exec(sql)?.[1]?.toLowerCase() ?? "?";
  const table = /(?:from|into|update)\s+"(\w+)"/i.exec(sql)?.[1] ?? "?";

  return `${verb} ${table}`;
}
