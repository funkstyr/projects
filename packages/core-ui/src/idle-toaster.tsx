import { useEffect, useState } from "react";
import type { JSX } from "react";

import { lazyModule } from "./lazy-popup";
import { toast } from "./toast";
import { whenIdle } from "./when-idle";

const toaster = lazyModule(() => import("./toaster"));

function reportLoadError(error: Error): void {
  console.error("The toast stack didn't load", error);
}

// The app's toast stack (toaster.tsx), loaded once the browser is idle, or at once when a toast
// comes first. `toast()` keeps its queue whether or not a stack is on the page, so a toast
// fired before this loads still shows.
export function IdleToaster(): JSX.Element | null {
  const [loaded, setLoaded] = useState(toaster.loaded);

  useEffect(() => {
    if (loaded !== undefined) {
      return undefined;
    }

    const load = () => {
      toaster.load().then((module) => setLoaded(() => module), reportLoadError);
    };

    const unsubscribe = toast.subscribe(load);
    const cancelIdle = whenIdle(load);

    if (toast.toasts().length > 0) {
      load();
    }

    return () => {
      unsubscribe();
      cancelIdle();
    };
  }, [loaded]);

  return loaded === undefined ? null : <loaded.Toaster />;
}
