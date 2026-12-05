import type { JSX, ReactNode } from "react";

import { useChatDraft } from "./chat-draft";
import type { ChatDraft } from "./chat-draft";
import { MessageInput } from "./chat/message-input";
import { MessageList } from "./chat/message-list";
import { TypingIndicator } from "./chat/typing-indicator";
import type { ChatActions, RoomChat } from "./use-room-chat";

type ChatPanelProps = {
  chat: RoomChat;
  actions: ChatActions;
  // Whether the Room's socket is open; the input waits for it.
  connected: boolean;
  // Why this viewer can't send yet, though they read along (a guest without
  // a Seat): the input stays, disabled, and says so.
  sendBlocked?: string | undefined;
  // The message being typed, when the page holds it (see `useChatDraft`); else the panel does.
  draft?: ChatDraft | undefined;
  // What a Spectator sees in place of the input.
  children: ReactNode;
};

// A Room's chat: the timeline, then who's typing and the input for a
// Member, or `children` for a Spectator. Fills its container's
// height; the timeline scrolls.
export function ChatPanel({
  chat,
  actions,
  connected,
  sendBlocked,
  draft,
  children,
}: ChatPanelProps): JSX.Element {
  const ownDraft = useChatDraft();

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <MessageList timeline={chat.timeline} displayNamesByUserId={chat.displayNamesByUserId} />

      {chat.myRole === "spectator" ? (
        children
      ) : (
        <>
          <TypingIndicator
            typingUserIds={chat.typingUserIds}
            displayNamesByUserId={chat.displayNamesByUserId}
            myUserId={chat.myUserId}
          />

          <MessageInput
            draft={draft ?? ownDraft}
            onSend={actions.sendMessage}
            onTyping={actions.sendTypingPing}
            disabled={!connected}
            blockedReason={sendBlocked}
          />
        </>
      )}
    </div>
  );
}
