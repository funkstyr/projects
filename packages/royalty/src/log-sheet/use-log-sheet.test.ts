import { renderHook } from "@testing-library/react";
import { expect, test } from "vitest";

import type { ChatLine } from "@projects/room-client/use-room-chat";

import { useLogSheet } from "./use-log-sheet";

function lines(count: number): ReadonlyArray<ChatLine> {
  return Array.from({ length: count }, (_, i) => ({
    id: `m-${i}`,
    author: "Alice",
    text: `hello ${i}`,
    mine: false,
  }));
}

type Props = { chat: ReadonlyArray<ChatLine>; sideChatShown: boolean };

const render = (initial: Props) =>
  renderHook(({ chat, sideChatShown }: Props) => useLogSheet([], chat, sideChatShown), {
    initialProps: initial,
  });

test("others' messages count as unread while only the ticker shows the chat", () => {
  const { result, rerender } = render({ chat: lines(0), sideChatShown: false });

  rerender({ chat: lines(2), sideChatShown: false });

  expect(result.current.unread).toBe(2);
});

// At 640px and wider the Table's side chat shows every message and the ticker is hidden: turning
// a phone to landscape and back mustn't bring back messages already seen there as unread.
test("messages shown in the side chat aren't unread once the ticker is back", () => {
  const { result, rerender } = render({ chat: lines(0), sideChatShown: false });

  rerender({ chat: lines(1), sideChatShown: false });
  rerender({ chat: lines(1), sideChatShown: true });
  rerender({ chat: lines(3), sideChatShown: true });
  rerender({ chat: lines(3), sideChatShown: false });

  expect(result.current.unread).toBe(0);

  rerender({ chat: lines(4), sideChatShown: false });

  expect(result.current.unread).toBe(1);
});
