import { reportInvariantsTo, throwOnInvariants } from "@projects/room-protocol/invariant";

// What a broken runtime invariant (`@projects/room-protocol/invariant`) does in the Bun server's
// process, from its NODE_ENV (apps/server calls it at startup): in production it's logged as
// `invariant_failed` at error level and the Room carries on; in development and tests it
// throws, so the bug stops the step and shows. The rooms-worker sets its own from a var.
export function applyInvariantMode(nodeEnv: "development" | "production" | "test"): void {
  if (nodeEnv !== "production") {
    throwOnInvariants();

    return;
  }

  reportInvariantsTo(({ name, detail }) => {
    console.error("invariant_failed", { invariant: name, ...detail });
  });
}
