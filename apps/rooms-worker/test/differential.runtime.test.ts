import { afterAll, beforeAll, expect, it } from "vitest";

import { playOnBun } from "./differential/bun-host";
import { SCENARIOS } from "./differential/scenarios";
import { transcriptOf } from "./differential/transcript";
import { playOnWorker } from "./differential/worker-host";
import { startWorker } from "./harness";

const server = startWorker({ GUEST_ROOM_CHAT: "on" });

beforeAll(() => server.listen());

afterAll(() => server.close());

// One table of scenarios, played on both Room hosts: the Bun server's
// RoomActor in-process and this Worker's Durable Object in workerd. What each
// socket heard and what the Room stored must match once ids are named and
// what the hosts do differently by design is left out (`transcript.ts`).
it.each(SCENARIOS.map((scenario, index) => ({ scenario, slug: `diff${index}x` })))(
  "$scenario.name",
  async ({ scenario, slug }) => {
    const bun = transcriptOf(await playOnBun(scenario, slug));
    const worker = transcriptOf(await playOnWorker(server, scenario, slug));

    expect(worker).toEqual(bun);
  },
);
