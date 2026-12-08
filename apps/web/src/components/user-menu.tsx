import { useEffect, useState } from "react";

import { lazyModule } from "@projects/core-ui/lazy-popup";
import { Skeleton } from "@projects/core-ui/skeleton";

// The session part (user-menu-session.tsx) brings the sign-in client with it, so it's its own
// chunk. It starts loading as soon as the header mounts, and the header shows the same skeleton it
// shows while the session is fetched, so nothing visible changes.
const userMenuSession = lazyModule(() => import("./user-menu-session"));

export default function UserMenu() {
  const [session, setSession] = useState(userMenuSession.loaded);

  // `load` is one shared promise, so a remount, or a header that finds it loaded, asks once.
  useEffect(() => {
    let mounted = true;

    const loadSession = async (): Promise<void> => {
      try {
        const loaded = await userMenuSession.load();

        if (mounted) {
          setSession(loaded);
        }
      } catch (error) {
        console.error("The account menu's code didn't load", error);
      }
    };

    void loadSession();

    return () => {
      mounted = false;
    };
  }, []);

  if (session === undefined) {
    return <Skeleton className="h-9 w-24" />;
  }

  return <session.UserMenuSession />;
}
