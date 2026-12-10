import type { TestHarness } from "wrangler";

import { connectGuest, eventually } from "../harness";
import { BARRIER_KIND, intentIdFor, payloadFor } from "./scenario";
import type { HostRun, Scenario, Step, Viewer } from "./scenario";

type Guest = Awaited<ReturnType<typeof connectGuest>>;

const SECRETS: ReadonlyMap<Viewer, string> = new Map([
  ["host", crypto.randomUUID()],
  ["bob", crypto.randomUUID()],
  ["carol", crypto.randomUUID()],
]);

// The Worker's public id for a guest secret (`guestPlayerId` in room-session.ts).
async function guestId(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");

  return `g-${hex.slice(0, 16)}`;
}

// The Worker's side: guests over real WebSockets to the Room's Durable
// Object. After each step every open socket sends a barrier and waits for its
// refusal, so it has heard everything the step sent it (a socket's messages
// arrive in order). Time can't be moved in workerd, so a grace runs out by
// making the stored vacates due and letting the alarm fire.
export async function playOnWorker(
  server: TestHarness,
  scenario: Scenario,
  slug: string,
): Promise<HostRun> {
  const worker = server.getWorker();
  const storage = () => worker.getDurableObjectStorage("ROOM", { name: slug });
  const sockets: Array<{ who: Viewer; guest: Guest }> = [];
  const open = new Map<Viewer, Guest>();
  let barriers = 0;
  let sent = 0;

  // A socket the Room closed (after Play again) has nothing more to hear.
  const settle = async (): Promise<void> => {
    for (const guest of open.values()) {
      barriers += 1;

      const intentId = `barrier-${barriers}`;

      const answered = (): boolean =>
        guest.closed() ||
        guest.all("room.intent_rejected").some((m) => m.payload?.["intentId"] === intentId);

      if (!guest.closed()) {
        guest.send(BARRIER_KIND, {}, intentId);
      }

      // eslint-disable-next-line no-await-in-loop -- one socket at a time
      await eventually(async () => (answered() ? true : undefined));
    }
  };

  // The Room has seen the socket go once it holds the guest's vacate.
  const vacateStored = async (who: Viewer): Promise<void> => {
    const id = await guestId(SECRETS.get(who) ?? "");

    await eventually(async () => {
      const rows = await (await storage()).exec("SELECT at FROM vacate WHERE user_id = ?", id);

      return rows.length > 0 ? true : undefined;
    });
  };

  const close = (who: Viewer): void => {
    const guest = open.get(who);

    if (guest !== undefined) {
      guest.close();
      open.delete(who);
    }
  };

  const seed = async (kind: string, count: number): Promise<void> => {
    const db = await storage();
    const rows = await db.exec<{ last: number | null }>("SELECT max(position) AS last FROM event");
    const next = (rows[0]?.last ?? -1) + 1;
    const from = await guestId(SECRETS.get("host") ?? "");

    await db.exec(
      `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
       INSERT INTO event (position, body)
       SELECT ? + i, json_object('kind', ?, 'payload', json_object('text', 'seed ' || i),
         'id', 'seed-' || i, 'ts', 0, 'position', ? + i, 'from', ?, 'durable', json('true'))
       FROM n`,
      count - 1,
      next,
      kind,
      next,
      from,
    );
  };

  const restart = async (): Promise<void> => {
    for (const who of open.keys()) {
      close(who);
    }

    await worker.evictDurableObject("ROOM", { name: slug, webSockets: "close" });
  };

  const play = async (step: Step): Promise<void> => {
    switch (step.do) {
      case "connect": {
        const secret = step.who === "watcher" ? null : (SECRETS.get(step.who) ?? null);

        const guest = await connectGuest(server, slug, { kind: "royalty", secret });

        open.set(step.who, guest);
        sockets.push({ who: step.who, guest });

        return undefined;
      }

      case "send": {
        const guest = open.get(step.who);

        if (guest === undefined) {
          throw new Error(`${step.who} sends with no socket open`);
        }

        sent += 1;
        guest.send(
          step.kind,
          payloadFor(step.payload, slug),
          step.intentId ?? intentIdFor(step.who, sent),
        );

        return undefined;
      }

      case "disconnect":
        close(step.who);

        return step.who === "watcher" ? undefined : vacateStored(step.who);
      case "restart":
        return restart();
      case "graceRunsOut": {
        const db = await storage();
        await db.exec("UPDATE vacate SET at = 1");

        // A connection re-arms the alarm, now in the past, so it fires. A
        // Spectator's comes and goes unheard by anyone else.
        const probe = await connectGuest(server, slug, { kind: "royalty", secret: null });

        await eventually(async () => {
          const left = await (await storage()).exec("SELECT user_id FROM vacate");

          return left.length === 0 ? true : undefined;
        });
        probe.close();

        return undefined;
      }

      case "seedLog":
        await seed(step.kind, step.count);

        return restart();
    }
  };

  for (const step of scenario.steps) {
    // eslint-disable-next-line no-await-in-loop -- a script, in order
    await play(step);
    // eslint-disable-next-line no-await-in-loop -- each step settles first
    await settle();
  }

  const stored = await (
    await storage()
  ).exec<{ kind: string }>(
    "SELECT json_extract(body, '$.kind') AS kind FROM event ORDER BY position",
  );

  for (const who of open.keys()) {
    close(who);
  }

  const ids = new Map<string, Viewer>();

  for (const [who, secret] of SECRETS) {
    // eslint-disable-next-line no-await-in-loop -- three hashes
    ids.set(await guestId(secret), who);
  }

  const heard = sockets.map(({ who, guest }) => ({ who, heard: [...guest.heard()] }));

  return { sockets: heard, ids, storedKinds: stored.map((row) => row.kind) };
}
