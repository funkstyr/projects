import { afterAll, beforeAll, expect, it } from "vitest";

import { connectGuest, eventually, startWorker } from "./harness";

const server = startWorker();

beforeAll(() => server.listen());

afterAll(() => server.close());

type Tally = { applied: number; rejected: Record<string, number> };

type RoomEnv = { ROOM: { getByName: (name: string) => { intentTally: () => Promise<Tally> } } };

// Analytics Engine writes go nowhere under workerd, so the Room's own tally
// of the data points it wrote is read over RPC instead.
async function tallyOf(slug: string): Promise<Tally> {
  const env = await server.getWorker<RoomEnv>().getEnv();

  return env.ROOM.getByName(slug).intentTally();
}

it("records each guest intent once, applied or rejected with its reason", async () => {
  const slug = "intents1";
  const guest = await connectGuest(server, slug, { kind: "royalty" });

  guest.send("royalty.claim_seat");
  await guest.latest("royalty.state_snapshot", (p) => p?.["mySeat"] !== null);
  guest.send("royalty.claim_seat");
  await guest.latest("room.intent_rejected");

  const tally = await eventually(async () => {
    const now = await tallyOf(slug);

    return now.applied + Object.keys(now.rejected).length >= 2 ? now : undefined;
  });

  expect(tally).toEqual({ applied: 1, rejected: { already_seated: 1 } });

  guest.close();
});

it("counts a Spectator's refused intent", async () => {
  const slug = "intents2";
  const host = await connectGuest(server, slug, { kind: "royalty" });
  const spectator = await connectGuest(server, slug, { kind: "royalty", secret: null });

  spectator.send("royalty.claim_seat");
  await spectator.latest("room.intent_rejected");

  expect(await tallyOf(slug)).toEqual({ applied: 0, rejected: { spectator_cannot_act: 1 } });

  host.close();
  spectator.close();
});

it("leaves the bots' moves out: only what a guest's socket sends counts", async () => {
  const slug = "intents3";
  const guest = await connectGuest(server, slug, { kind: "royalty" });

  guest.send("royalty.claim_seat");
  await guest.latest("royalty.state_snapshot", (p) => p?.["mySeat"] !== null);
  guest.send("royalty.start");
  await guest.latest("royalty.game_started");
  guest.send("royalty.release_seat");
  await guest.latest("royalty.state_snapshot", (p) => p?.["mySeat"] === null);

  // Bots play the Game out once its only Player stands up.
  await guest.latest("royalty.hand_played");
  await eventually(async () => (guest.all("royalty.hand_played").length > 3 ? true : undefined));

  expect(await tallyOf(slug)).toEqual({ applied: 3, rejected: {} });

  guest.close();
});
