import type { IntentId } from "@projects/room-protocol/ids";
import { VACATE_GRACE_MS } from "@projects/room-protocol/limits";
import type { ActorIntent } from "@projects/room-protocol/room-kind";

import { iid, uid } from "../_ids-test-utils";
import { TTL_MS } from "../ttl";
import type { Rng } from "./_prng";

export const SIM_USERS = ["alice", "bob", "carol", "dave"] as const;

// One thing that happens to the Room. A round's steps run together.
export type SimStep =
  | { step: "attach"; userId: string; connectionId: string }
  | { step: "detach"; connectionId: string }
  | { step: "leave"; connectionId: string; intentId: IntentId }
  | { step: "submit"; connectionId: string; intent: ActorIntent; label: string }
  | { step: "advance"; ms: number };

// Steps run together, or a cold restart: every socket closes and a fresh
// actor rebuilds the Room from the database.
export type SimRound = { round: "together"; steps: Array<SimStep> } | { round: "restart" };

export type StepOptions = {
  // Lets one round touch a user more than once (an attach while their last
  // socket closes). On in the default run; the pinned races were found with
  // it off, so their seeds replay that way.
  sameUserTogether: boolean;
};

// What the generator knows of the run so far: the sockets open since an
// earlier round, by owner, and the last intent each sent.
export type StepModel = {
  live: Map<string, string>;
  lastIntent: Map<string, ActorIntent>;
  nextId: number;
};

export function emptyModel(): StepModel {
  return { live: new Map(), lastIntent: new Map(), nextId: 1 };
}

const ADVANCES = [1000, VACATE_GRACE_MS + 1, TTL_MS + 1];

export function nextRound(rng: Rng, model: StepModel, options: StepOptions): SimRound {
  if (model.live.size > 0 && rng.next() < 0.04) {
    return { round: "restart" };
  }

  const steps: Array<SimStep> = [];
  const busy = new Set<string>();
  const wanted = 1 + rng.int(3);

  while (steps.length < wanted) {
    const step = nextStep(rng, model);
    const owner = ownerOf(step, model);

    if (owner !== null && busy.has(owner) && !options.sameUserTogether) {
      continue;
    }

    if (owner !== null) {
      busy.add(owner);
    }

    steps.push(step);
  }

  return { round: "together", steps };
}

// The round is over: the model learns which sockets it opened and closed.
export function afterRound(model: StepModel, round: SimRound): void {
  if (round.round === "restart") {
    model.live.clear();
    model.lastIntent.clear();

    return;
  }

  for (const step of round.steps) {
    if (step.step === "attach") {
      model.live.set(step.connectionId, step.userId);
    } else if (step.step === "detach") {
      model.live.delete(step.connectionId);
      model.lastIntent.delete(step.connectionId);
    } else if (step.step === "submit") {
      model.lastIntent.set(step.connectionId, step.intent);
    }
  }
}

export function describeRound(round: SimRound): string {
  return round.round === "restart" ? "restart" : round.steps.map(describeStep).join(" | ");
}

function describeStep(step: SimStep): string {
  switch (step.step) {
    case "attach":
      return `attach ${step.userId} ${step.connectionId}`;
    case "detach":
      return `detach ${step.connectionId}`;
    case "leave":
      return `leave ${step.connectionId}`;
    case "submit":
      return `submit ${step.label} ${step.connectionId}`;
    case "advance":
      return `advance ${step.ms}ms`;
    default: {
      const unknownStep: never = step;

      throw new Error(`unknown sim step: ${JSON.stringify(unknownStep)}`);
    }
  }
}

function nextStep(rng: Rng, model: StepModel): SimStep {
  const open = [...model.live.keys()];

  const kind = rng.weighted<SimStep["step"]>([
    ["attach", 3],
    ["detach", open.length === 0 ? 0 : 2],
    ["leave", open.length === 0 ? 0 : 1],
    ["submit", open.length === 0 ? 0 : 4],
    ["advance", 2],
  ]);

  switch (kind) {
    case "attach":
      return { step: "attach", userId: rng.pick(SIM_USERS), connectionId: freshId(model, "c") };
    case "detach":
      return { step: "detach", connectionId: rng.pick(open) };
    case "leave":
      return { step: "leave", connectionId: rng.pick(open), intentId: iid(freshId(model, "i")) };
    case "submit":
      return submitStep(rng, model, rng.pick(open));
    case "advance":
      return { step: "advance", ms: rng.pick(ADVANCES) };
    default: {
      const unknownKind: never = kind;

      throw new Error(`unknown sim step: ${JSON.stringify(unknownKind)}`);
    }
  }
}

// A legal intent, a junk one (system-only, or a move the lobby refuses), or
// the socket's last intent again, same id.
function submitStep(rng: Rng, model: StepModel, connectionId: string): SimStep {
  const last = model.lastIntent.get(connectionId);

  const label = rng.weighted([
    ["claim", 3],
    ["release", 2],
    ["chat", 2],
    ["vacate", 1],
    ["pass", 1],
    ["duplicate", last === undefined ? 0 : 1],
  ]);

  if (label === "duplicate" && last !== undefined) {
    return { step: "submit", connectionId, intent: last, label: `again ${last.kind}` };
  }

  const intentId = freshId(model, "i");
  const intent = intentFor(label, intentId, rng);

  return { step: "submit", connectionId, intent, label: intent.kind };
}

function intentFor(label: string, id: string, rng: Rng): ActorIntent {
  const intentId = iid(id);

  switch (label) {
    case "claim":
      return { kind: "royalty.claim_seat", payload: {}, intentId };
    case "release":
      return { kind: "royalty.release_seat", payload: {}, intentId };
    case "vacate":
      return { kind: "royalty.vacate", payload: { userId: uid(rng.pick(SIM_USERS)) }, intentId };
    case "pass":
      return { kind: "royalty.pass", payload: {}, intentId };
    default:
      return { kind: "chat.send_message", payload: { text: "hi" }, intentId };
  }
}

function ownerOf(step: SimStep, model: StepModel): string | null {
  switch (step.step) {
    case "attach":
      return step.userId;
    case "advance":
      return null;
    case "detach":
    case "leave":
    case "submit":
      return model.live.get(step.connectionId) ?? null;
    default: {
      const unknownStep: never = step;

      throw new Error(`unknown sim step: ${JSON.stringify(unknownStep)}`);
    }
  }
}

function freshId(model: StepModel, prefix: string): string {
  const id = `${prefix}${model.nextId}`;
  model.nextId += 1;

  return id;
}
