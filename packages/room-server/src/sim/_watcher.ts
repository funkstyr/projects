import type { EventEnvelope } from "@projects/room-protocol/envelope";

import { cid } from "../_ids-test-utils";
import { userIdOf } from "../_room-actor-test-utils";
import type { Connection } from "../types";
import type { Problem } from "./_problems";

// A Spectator socket that hears everything the Room broadcasts, and checks
// what can only be seen as it arrives: durable events in position order.
export class Watcher {
  readonly connection: Connection;
  // The last presence each Member was announced with: true for online.
  readonly presence = new Map<string, boolean>();
  readonly problems: Array<Problem> = [];
  // The position the Room had when the watcher arrived.
  private firstPosition: number | null = null;
  private readonly heard = new Set<number>();
  private highest = -1;

  constructor(connectionId: string) {
    this.connection = {
      connectionId: cid(connectionId),
      userId: null,
      send: (event) => {
        this.hear(event);
      },
      close: () => {},
    };
  }

  // What the durable positions heard so far get wrong: a gap, a repeat, or
  // not reaching the actor's next position. Order is checked as they arrive.
  positionProblems(nextPosition: number): Array<Problem> {
    if (this.firstPosition === null) {
      return [];
    }

    const span = nextPosition - this.firstPosition;

    if (this.heard.size === span && this.highest < nextPosition) {
      return [];
    }

    const heard = [...this.heard].toSorted((a, b) => a - b).join(", ");

    return [
      {
        rule: "positions",
        detail: `heard positions [${heard}] from ${this.firstPosition}, but the actor's next is ${nextPosition}`,
      },
    ];
  }

  private hear(event: EventEnvelope): void {
    if (event.kind === "room.snapshot") {
      this.firstPosition ??= event.position;

      return;
    }

    if (event.durable) {
      this.heardDurable(event);
    }

    if (event.kind === "room.member_online" || event.kind === "room.member_offline") {
      this.presence.set(userIdOf(event), event.kind === "room.member_online");
    }
  }

  private heardDurable(event: EventEnvelope): void {
    if (event.position < this.highest) {
      this.problems.push({
        rule: "position-order",
        detail: `${event.kind} at position ${event.position} arrived after position ${this.highest}`,
      });
    }

    this.heard.add(event.position);
    this.highest = Math.max(this.highest, event.position);
  }
}
