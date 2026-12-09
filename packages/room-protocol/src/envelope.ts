import { type } from "arktype";

import { eventPosition, intentId } from "./ids";

export const intentEnvelope = type({
  kind: "string >= 1",
  payload: "unknown",
  intentId,
});

export type IntentEnvelope = typeof intentEnvelope.inferIn;

export const eventEnvelope = type({
  kind: "string >= 1",
  payload: "unknown",
  id: "string >= 1",
  ts: "number.integer >= 0",
  position: eventPosition,
  from: "string | null",
  durable: "boolean",
  "replyTo?": "string >= 1",
});

export type EventEnvelope = typeof eventEnvelope.inferIn;
