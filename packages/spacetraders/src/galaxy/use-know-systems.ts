import { useEffect } from "react";

import { useSession } from "../session/use-session";
import { defaultKnownSystems, knowSystems } from "./known-systems";
import type { KnownReason } from "./known-systems";

// Records `symbols` as known systems for `reason`, under the active agent's server reset, each
// time the list changes.
export function useKnowSystems(symbols: ReadonlyArray<string>, reason: KnownReason): void {
  const resetDate = useSession().agent?.resetDate;

  const key = symbols.join(",");

  useEffect(() => {
    if (resetDate === undefined || key === "") {
      return;
    }

    knowSystems(defaultKnownSystems(), resetDate, key.split(","), reason);
  }, [key, reason, resetDate]);
}
