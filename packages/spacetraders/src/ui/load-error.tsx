import type { ReactElement, ReactNode } from "react";

import { Button } from "@projects/core-ui/button";
import { apiErrorMessage } from "@projects/spacetraders-api/query";

type LoadErrorProps = {
  // What failed to load, as the page names it: "Could not load {what}."
  what: ReactNode;
  error: Parameters<typeof apiErrorMessage>[0];
  onRetry: () => void;
};

// A page whose data failed to load: what, why (the API's message, or which field of its answer
// this app couldn't read), and Retry.
export function LoadError({ what, error, onRetry }: LoadErrorProps): ReactElement {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-sm">
      <p>Could not load {what}.</p>

      <p className="text-muted-foreground">{apiErrorMessage(error)}</p>

      <Button type="button" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
