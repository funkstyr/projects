import type { MemberView } from "@projects/room-client/use-room-chat";

type Props = {
  members: ReadonlyArray<MemberView>;
  myUserId: string | null;
  spectatorCount: number;
};

// The Room's Members beside the chat, from `sm` up. A phone opens them in `MembersSheet`.
export function MemberList(props: Props): React.ReactElement {
  return (
    <aside className="bg-background hidden w-48 shrink-0 border-l px-3 py-2 sm:block">
      <h2 className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">
        Members ({props.members.length})
      </h2>

      <MemberItems {...props} />
    </aside>
  );
}

// Who is in the Room, online or not, and how many watch.
export function MemberItems({ members, myUserId, spectatorCount }: Props): React.ReactElement {
  return (
    <>
      <ul className="space-y-1">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center gap-2 text-sm">
            <span
              className={`inline-block size-2 rounded-full ${
                m.online ? "bg-emerald-500" : "bg-muted-foreground/40"
              }`}
              aria-hidden
            />

            <span className="truncate">
              {m.displayName}
              {m.userId === myUserId ? <span className="text-muted-foreground"> (you)</span> : null}
              <span className="sr-only">{m.online ? " (online)" : " (offline)"}</span>
            </span>
          </li>
        ))}
      </ul>

      {spectatorCount > 0 ? (
        <p className="text-muted-foreground mt-3 text-xs">+ {spectatorCount} watching</p>
      ) : null}
    </>
  );
}
