import { type } from "arktype";

import { reportInvariantsTo, throwOnInvariants } from "@projects/room-protocol/invariant";
import { parseAllowedOrigins } from "@projects/room-server/origin";

import { logEvent } from "./log";

// The Worker's vars and bindings, checked once per isolate on its first request. An empty or
// mistyped `ALLOWED_ORIGINS` would otherwise refuse every page (403s that look like an
// attack being stopped); a missing binding would fail deep inside a Durable Object.

// Comma-separated origins, each a scheme, a host (with at most one `*`, for a DNS label, as
// room-server's origin rules allow) and an optional port, with no path. A literal, so the
// build can precompile it (ADR 0013).
const ORIGIN_LIST =
  /^\s*https?:\/\/(?![^,]*\*[^,]*\*)[a-z0-9.*-]+(?::\d{1,5})?(?:\s*,\s*https?:\/\/(?![^,]*\*[^,]*\*)[a-z0-9.*-]+(?::\d{1,5})?)*\s*$/i;

const originList = type(ORIGIN_LIST).describe(
  'a comma-separated list of origins, like "https://example.com,http://localhost:4173"',
);

const workerEnv = type({
  ALLOWED_ORIGINS: originList,
  // Seated guests' chat in Royalty Rooms: `room-kinds.ts` reads it. A typo ("true") would
  // otherwise read as off without a word.
  GUEST_ROOM_CHAT: "'on' | 'off'",
  // What a broken runtime invariant does: `applyInvariantMode` reads it.
  INVARIANTS: "'throw' | 'log'",
  ROOM: "object",
  LOBBY: "object",
  ROYALTY_ANALYTICS: "object",
  INTENT_ANALYTICS: "object",
  GAME_ARCHIVE: "object",
});

export type WorkerEnvCheck =
  | { ok: true; origins: ReadonlyArray<string> }
  | { ok: false; problem: string };

// The Worker's `Env` as the check reads it: a binding may be missing (a config without it).
export type WorkerEnvInput = {
  ALLOWED_ORIGINS: string;
  GUEST_ROOM_CHAT: string;
  INVARIANTS: string;
  ROOM?: object;
  LOBBY?: object;
  ROYALTY_ANALYTICS?: object;
  INTENT_ANALYTICS?: object;
  GAME_ARCHIVE?: object;
};

export function checkWorkerEnv(env: WorkerEnvInput): WorkerEnvCheck {
  const checked = workerEnv(env);

  if (checked instanceof type.errors) {
    return { ok: false, problem: checked.summary };
  }

  return { ok: true, origins: parseAllowedOrigins(checked.ALLOWED_ORIGINS) };
}

// The env check for one isolate: `env` is fixed for its life, so the first request checks it
// (logging `worker_env_invalid` once if it's wrong) and later ones reuse the answer.
export function envOnce(): (env: WorkerEnvInput) => WorkerEnvCheck {
  let check: WorkerEnvCheck | undefined;

  return (env) => {
    if (check === undefined) {
      check = checkWorkerEnv(env);

      if (!check.ok) {
        logEvent("worker_env_invalid", { problem: check.problem }, "error");
      }
    }

    return check;
  };
}

// What every request gets while the env is wrong: not 403s that look like foreign sites
// being stopped, but a 500 that says what to fix.
export function misconfigured(problem: string): Response {
  return new Response(`Rooms are misconfigured: ${problem}`, { status: 500 });
}

// Sets what a broken invariant does in this isolate: production's `INVARIANTS` "log" logs
// `invariant_failed` at error level and carries on; anything else throws.
export function applyInvariantMode(env: { INVARIANTS: string }): void {
  if (env.INVARIANTS !== "log") {
    throwOnInvariants();

    return;
  }

  reportInvariantsTo(({ name, detail }) => {
    logEvent("invariant_failed", { invariant: name, ...detail }, "error");
  });
}
