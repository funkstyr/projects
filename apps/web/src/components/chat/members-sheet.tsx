import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@projects/core-ui/sheet";
import type { MemberView } from "@projects/room-client/use-room-chat";

import { MemberItems } from "./member-list";

type Props = {
  members: ReadonlyArray<MemberView>;
  myUserId: string | null;
  spectatorCount: number;
};

// On a phone the Members list would squeeze the chat, so it opens from the Room's header
// as a bottom sheet instead. From `sm` up the list sits beside the chat and this is hidden.
export function MembersSheet(props: Props): React.ReactElement {
  const title = `Members (${props.members.length})`;

  return (
    <Sheet>
      <SheetTrigger variant="outline" className="sm:hidden">
        {title}
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle className="text-base">{title}</SheetTitle>
        </SheetHeader>

        <SheetBody aria-label="Members" tabIndex={0}>
          <MemberItems {...props} />
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
