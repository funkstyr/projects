import { describe, expect, it } from "vitest";

import { decodeEvent } from "./kinds";
import {
  CHAT_REJECTIONS,
  HOST_REJECTIONS,
  REJECTION_REASONS,
  ROYALTY_REJECTIONS,
} from "./rejections";

function rejection(reason: string): string {
  return JSON.stringify({
    kind: "room.intent_rejected",
    payload: { intentId: "i-1", reason },
    id: "rej-1",
    ts: 0,
    position: 0,
    from: null,
    durable: false,
  });
}

describe("REJECTION_REASONS", () => {
  it("names each reason once, from every list", () => {
    expect(new Set(REJECTION_REASONS).size).toBe(REJECTION_REASONS.length);
    expect(REJECTION_REASONS).toEqual(
      expect.arrayContaining([...HOST_REJECTIONS, ...CHAT_REJECTIONS, ...ROYALTY_REJECTIONS]),
    );
  });

  it("decodes a rejection with a reason from a kind's list, and no other", () => {
    expect(decodeEvent(rejection("seat_required"))).toMatchObject({ ok: true });
    expect(decodeEvent(rejection("seat_needed"))).toMatchObject({ ok: false });
  });
});
