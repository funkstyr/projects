import { useMemo, useState } from "react";

// The message being typed. A page that shows its chat in more than one place, or in a panel
// that unmounts (a sheet's tab), holds it with `useChatDraft` and passes it to each `ChatPanel`,
// so a half-typed line survives and reads the same everywhere.
export type ChatDraft = { text: string; setText: (text: string) => void };

export function useChatDraft(): ChatDraft {
  const [text, setText] = useState("");

  return useMemo(() => ({ text, setText }), [text]);
}
