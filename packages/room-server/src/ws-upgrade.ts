import { customAlphabet } from "nanoid";

import type { ConnectionId, RoomSlug, UserId } from "@projects/room-protocol/ids";
import { decodeIntent } from "@projects/room-protocol/kinds";
import type { RejectionReason } from "@projects/room-protocol/rejections";

import { memberId } from "./checked-ids";
import { getOrCreateActorBySlug } from "./room-registry";
import type { RegistryDeps } from "./room-registry";
import type { AuthRevalidator, Connection } from "./types";

const connectionIdAlphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
const generateConnectionId = customAlphabet(connectionIdAlphabet, 16);

// The one place a ConnectionId is made: a fresh id for one socket on this host.
// It's never on the wire, so it has no schema to check it with.
function newConnectionId(): ConnectionId {
  // SAFETY: nanoid's fresh 16-character id, made here for this socket alone; a
  // ConnectionId is exactly that, and no other string becomes one.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the brand's only constructor (see SAFETY)
  return generateConnectionId() as ConnectionId;
}

const eventIdAlphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
const generateRejectionId = customAlphabet(eventIdAlphabet, 21);

// `userId` is the authenticated id at upgrade time, or `null` for a
// cookie-less anonymous Spectator. Promotion to a Member requires a fresh
// WS connection (i.e. the client must reconnect after sign-in) — the
// upgrade request's headers are not re-evaluated mid-connection.
export type RoomUpgradeContext = {
  userId: UserId | null;
  slug: RoomSlug;
  roomId: string;
  connectionId: ConnectionId;
};

export type AuthoriseSuccess = { ok: true; ctx: RoomUpgradeContext };

export type AuthoriseFailure = { ok: false; status: number; reason: string };

// No Room has this slug, or it isn't one (the app checks the route's slug
// with `roomSlug` and answers this when it fails).
export const ROOM_NOT_FOUND: AuthoriseFailure = {
  ok: false,
  status: 404,
  reason: "room_not_found",
};

export type AuthoriseResult = AuthoriseSuccess | AuthoriseFailure;

// Resolves the better-auth session carried by a request's headers to its
// `userId`, or `null` when there is no valid session.
export type SessionLookup = (headers: Headers) => Promise<UserId | null>;

export type UpgradeDeps = RegistryDeps & { lookupSession?: SessionLookup };

// `@projects/auth` is loaded on first use rather than at module load so that
// importing this module (e.g. in tests that inject `lookupSession`) does not
// pull in the auth/db singletons and their env validation.
const lookupBetterAuthSession: SessionLookup = async (headers) => {
  const { auth } = await import("@projects/auth");
  const session = await auth.api.getSession({ headers });

  return session ? memberId(session.user.id) : null;
};

export async function authoriseRoomUpgrade(
  req: Request,
  slug: RoomSlug,
  deps: UpgradeDeps = {},
): Promise<AuthoriseResult> {
  const lookupSession = deps.lookupSession ?? lookupBetterAuthSession;
  const userId = await lookupSession(req.headers);

  const found = await getOrCreateActorBySlug(slug, deps);

  if (!found) {
    return ROOM_NOT_FOUND;
  }

  return {
    ok: true,
    ctx: {
      userId,
      slug,
      roomId: found.row.id,
      connectionId: newConnectionId(),
    },
  };
}

// Captures the handshake-time headers so the actor can re-check the
// better-auth session on every Member intent. Returns the live `userId` or
// `null` if the session has been revoked/expired.
export function buildAuthRevalidator(
  req: Request,
  lookupSession: SessionLookup = lookupBetterAuthSession,
): AuthRevalidator {
  const headers = req.headers;

  return async () => {
    const userId = await lookupSession(headers);

    return userId === null ? null : { userId };
  };
}

export type WsSend = (raw: string) => void;

export type WsClose = (code: number, reason: string) => void;

type ConnEntry = { conn: Connection; slug: RoomSlug };

const connByConnectionId = new Map<ConnectionId, ConnEntry>();

export async function onRoomOpen(
  ctx: RoomUpgradeContext,
  send: WsSend,
  close: WsClose,
  deps: RegistryDeps = {},
  revalidateAuth?: AuthRevalidator,
): Promise<void> {
  const found = await getOrCreateActorBySlug(ctx.slug, deps);

  if (!found) {
    close(1008, "room_disappeared");

    return;
  }

  const conn: Connection = {
    connectionId: ctx.connectionId,
    userId: ctx.userId,
    send: (ev) => send(JSON.stringify(ev)),
    close,
    revalidateAuth,
  };

  connByConnectionId.set(ctx.connectionId, { conn, slug: ctx.slug });

  await found.actor.attach(conn);
}

export async function onRoomMessage(
  ctx: RoomUpgradeContext,
  raw: string,
  send: WsSend,
  close: WsClose,
  deps: RegistryDeps = {},
): Promise<void> {
  const parsed = decodeIntent(raw);

  if (!parsed.ok) {
    sendRejection(send, parsed.intentId, parsed.reason, parsed.detail);

    return;
  }

  const intent = parsed.value;

  const found = await getOrCreateActorBySlug(ctx.slug, deps);

  if (!found) {
    close(1008, "room_disappeared");

    return;
  }

  // `onRoomOpen` runs before any `onRoomMessage`, so this entry is always
  // populated by the time a message arrives — close on the impossible.
  const entry = connByConnectionId.get(ctx.connectionId);

  if (!entry) {
    close(1011, "no_open_handshake");

    return;
  }

  if (intent.kind === "room.leave") {
    await found.actor.leave(entry.conn, intent.intentId);

    return;
  }

  await found.actor.submit(entry.conn, intent);
}

export function onRoomClose(ctx: RoomUpgradeContext, deps: RegistryDeps = {}): void {
  const entry = connByConnectionId.get(ctx.connectionId);

  if (!entry) {
    return;
  }

  connByConnectionId.delete(ctx.connectionId);

  // Best-effort detach; the registry holds the actor, so re-resolve lazily.
  // `detach` is async (it persists `lastSeenAt` and emits `member_offline`);
  // `detachQuietly` wraps both the registry lookup and the detach in one
  // try/catch. The cost on failure is a tiny memory leak in the
  // actor's `connections` map until the actor is GC'd, not a crash.
  void detachQuietly(ctx.slug, deps, entry.conn);
}

// For a graceful shutdown: closes every open Room socket and waits until each
// Member is detached. Detaching writes `last_seen_at`; a Member left at null
// would look online forever and never be reclaimed by the TTL sweep. Each
// entry is dropped first, so the socket's own close event detaches nothing.
export async function closeAllRoomConnections(
  code: number,
  reason: string,
  deps: RegistryDeps = {},
): Promise<void> {
  const open = [...connByConnectionId.values()];

  connByConnectionId.clear();

  await Promise.all(
    open.map(async ({ conn, slug }) => {
      conn.close(code, reason);
      await detachQuietly(slug, deps, conn);
    }),
  );
}

async function detachQuietly(slug: RoomSlug, deps: RegistryDeps, conn: Connection): Promise<void> {
  try {
    const found = await getOrCreateActorBySlug(slug, deps);

    await found?.actor.detach(conn);
  } catch (error) {
    console.error("onRoomClose: detach failed:", error);
  }
}

function sendRejection(
  send: WsSend,
  intentId: string,
  reason: RejectionReason,
  detail?: string,
): void {
  // Pre-actor rejection: the intent failed `parseIntent` or routing before
  // reaching a RoomActor, so we have no monotonic counter. `position` is
  // informational for transient events; `0` is a sentinel meaning
  // "not assigned by an actor".
  send(
    JSON.stringify({
      kind: "room.intent_rejected",
      payload: detail === undefined ? { intentId, reason } : { intentId, reason, detail },
      id: generateRejectionId(),
      ts: Date.now(),
      position: 0,
      from: null,
      durable: false,
    }),
  );
}
