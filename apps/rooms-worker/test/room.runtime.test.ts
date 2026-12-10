import { afterAll, beforeAll, expect, it } from "vitest";

import { EVENT_LOG_CAP } from "@projects/room-server/room-step";

import { connectGuest, listingOnceItIs, ORIGIN, startWorker } from "./harness";

type StoredEvent = { position: number; kind: string };

const server = startWorker();

beforeAll(() => server.listen());

afterAll(() => server.close());

it("rebuilds a Room from its event log after the object is evicted", async () => {
  const first = await connectGuest(server, "royevict", { kind: "royalty", visibility: "public" });

  first.send("royalty.claim_seat");

  await listingOnceItIs(server, "royalty", "royevict", (r) => r?.humanSeats === 1);

  // Hibernate keeps the guest's socket open while the object's memory is lost.
  await server
    .getWorker()
    .evictDurableObject("ROOM", { name: "royevict", webSockets: "hibernate" });

  const second = await connectGuest(server, "royevict", { kind: "royalty" });

  second.send("royalty.claim_seat");

  const listed = await listingOnceItIs(server, "royalty", "royevict", (r) => r?.humanSeats === 2);

  expect(listed).toMatchObject({ humanSeats: 2, queued: 0 });

  // The hibernated socket still hears the Room after the reload.
  second.send("royalty.release_seat");

  await expect(
    first.latest("royalty.state_snapshot", (p) => Array.isArray(p?.["seats"])),
  ).resolves.toMatchObject({ kind: "royalty.state_snapshot" });

  first.close();
  second.close();
});

it("seats a returning guest in their own Seat after the object is evicted", async () => {
  const guest = await connectGuest(server, "royback", { kind: "royalty" });

  guest.send("royalty.claim_seat");

  const seated = await guest.latest("royalty.state_snapshot", (p) => p?.["mySeat"] !== null);

  await server.getWorker().evictDurableObject("ROOM", { name: "royback", webSockets: "close" });

  const back = await connectGuest(server, "royback", { kind: "royalty", secret: guest.secret });

  const again = await back.latest("royalty.state_snapshot");

  expect(again.payload?.["mySeat"]).toBe(seated.payload?.["mySeat"]);

  back.close();
});

it("caps each kind's stored log on its own, as the Bun server does", async () => {
  const slug = "roylog";
  const guest = await connectGuest(server, slug, { kind: "royalty" });

  guest.send("royalty.claim_seat");
  await guest.latest("royalty.state_snapshot", (p) => p?.["mySeat"] !== null);

  const worker = server.getWorker();

  const readLog = async (): Promise<Array<StoredEvent>> => {
    const storage = await worker.getDurableObjectStorage("ROOM", { name: slug });

    return storage.exec<StoredEvent>(
      "SELECT position, json_extract(body, '$.kind') AS kind FROM event ORDER BY position",
    );
  };

  const royalty = await readLog();
  const next = (royalty.at(-1)?.position ?? -1) + 1;
  const seeded = EVENT_LOG_CAP + 10;

  // Another kind's events past its cap, as chat in a guest Room would write them.
  const storage = await worker.getDurableObjectStorage("ROOM", { name: slug });
  await storage.exec(
    `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
     INSERT INTO event (position, body)
     SELECT ? + i, json_object('kind', 'chat.message_sent', 'payload', json_object('text', 'm'),
       'id', 'seed-' || i, 'ts', 0, 'position', ? + i, 'from', 'g-seed', 'durable', json('true'))
     FROM n`,
    seeded - 1,
    next,
    next,
  );

  await worker.evictDurableObject("ROOM", { name: slug, webSockets: "close" });

  const back = await connectGuest(server, slug, { kind: "royalty", secret: guest.secret });

  back.send("royalty.release_seat");
  await back.latest("royalty.state_snapshot", (p) => p?.["mySeat"] === null);

  const log = await readLog();
  const chat = log.filter((row) => row.kind === "chat.message_sent").map((row) => row.position);

  expect(chat).toHaveLength(EVENT_LOG_CAP);
  expect(chat[0]).toBe(next + seeded - EVENT_LOG_CAP);
  expect(log.slice(0, royalty.length)).toEqual(royalty);
  expect(log.at(-1)).toMatchObject({ position: next + seeded, kind: "royalty.seat_changed" });

  back.close();
});

// A stored row that no longer decodes (written before the round-trip check, or by an older
// schema) is skipped on replay, but loudly: one error line naming its kind and position.
it("logs replay_skipped_event for a stored event that no longer decodes", async () => {
  const slug = "roybadrow";
  const guest = await connectGuest(server, slug, { kind: "royalty" });

  guest.send("royalty.claim_seat");
  await guest.latest("royalty.state_snapshot", (p) => p?.["mySeat"] !== null);

  const worker = server.getWorker();
  const storage = await worker.getDurableObjectStorage("ROOM", { name: slug });

  const [last] = await storage.exec<{ position: number }>(
    "SELECT max(position) AS position FROM event",
  );

  const position = (last?.position ?? -1) + 1;

  // Past chat's 2000-character limit: valid JSON, refused by the wire schema.
  await storage.exec(
    `INSERT INTO event (position, body) VALUES (?, json_object('kind', 'chat.message_sent',
       'payload', json_object('text', ?), 'id', 'seed-bad', 'ts', 0, 'position', ?,
       'from', 'g-seed', 'durable', json('true')))`,
    position,
    "x".repeat(2001),
    position,
  );

  await worker.evictDurableObject("ROOM", { name: slug, webSockets: "close" });

  const back = await connectGuest(server, slug, { kind: "royalty", secret: guest.secret });

  await back.latest("royalty.state_snapshot", (p) => p?.["mySeat"] !== null);

  const errors = server
    .getLogs()
    .filter((log) => log.level === "error")
    .map((log) => log.message)
    .join("\n");

  expect(errors).toMatch(new RegExp(`replay_skipped_event.*chat\\.message_sent.*${position}`, "s"));

  back.close();
});

// A number the Room reads back from its `meta` table that isn't one (`Number()` once made it
// NaN): the store refuses it as a broken invariant, which throws here as in dev and Previews.
it("refuses to load a Room whose stored listing count is corrupt", async () => {
  const slug = "roymeta";
  const guest = await connectGuest(server, slug, { kind: "royalty", visibility: "public" });

  guest.send("royalty.claim_seat");
  await listingOnceItIs(server, "royalty", slug, (r) => r?.humanSeats === 1);

  // The guest stays connected until the eviction closes its socket: a close handled first
  // would sync the Listing and could rewrite the counts after they're corrupted below.
  const worker = server.getWorker();
  const storage = await worker.getDurableObjectStorage("ROOM", { name: slug });

  await storage.exec(
    `INSERT OR REPLACE INTO meta (key, value)
     VALUES ('listing', 'listed'), ('listing_seats', '1x'), ('listing_queued', '0')`,
  );
  await worker.evictDurableObject("ROOM", { name: slug, webSockets: "close" });
  guest.close();

  const reconnect = server.fetch(`/ws/room/${slug}?kind=royalty&guest=${crypto.randomUUID()}`, {
    headers: { Upgrade: "websocket", Origin: ORIGIN },
  });

  await expect(reconnect).rejects.toThrow(/meta_number.*listing_seats.*1x/);
});
