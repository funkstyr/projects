import { useEffect } from "react";

import { Button } from "@projects/core-ui/button";

import { reportClientError } from "./client-error-reporter";

type ErrorScreenProps = {
  error: unknown;
  // How Reload reloads: the page, unless a test says otherwise.
  reload?: () => void;
};

const reloadPage = (): void => window.location.reload();

// The router's default error component (web and static): a page that throws while rendering
// shows this, not a blank page, and the error goes to the error reporter.
export function ErrorScreen({ error, reload = reloadPage }: ErrorScreenProps): React.ReactElement {
  useEffect(() => {
    reportClientError("boundary", error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-4 py-16 text-center"
    >
      <h1 className="text-2xl font-semibold">Something went wrong</h1>

      <p className="text-muted-foreground text-sm">
        This page hit an error. Reloading usually fixes it; your saved games are kept.
      </p>

      <Button onClick={reload}>Reload</Button>
    </div>
  );
}

// Throws while rendering when the page's URL has `?crash-test`: the home pages render it, so
// an e2e spec can check that a render error shows ErrorScreen.
// It never throws in server rendering, which has no page URL.
export function CrashProbe(): null {
  if (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("crash-test")
  ) {
    throw new Error("crash-test: a render error on purpose");
  }

  return null;
}
