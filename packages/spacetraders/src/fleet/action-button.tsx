import { useId } from "react";
import type { ReactElement, ReactNode } from "react";

import { Button } from "@projects/core-ui/button";

type ActionButtonProps = {
  disabled: boolean;
  pending: boolean;
  errorMessage: string | undefined;
  // Why it can't run now, shown under it as its description.
  reason?: string | undefined;
  onClick: () => void;
  children: ReactNode;
};

// A ship action with why it can't run, or its failure, shown right under it.
export function ActionButton({
  disabled,
  pending,
  errorMessage,
  reason,
  onClick,
  children,
}: ActionButtonProps): ReactElement {
  const reasonId = useId();

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        disabled={disabled || pending}
        aria-describedby={reason === undefined ? undefined : reasonId}
        onClick={onClick}
      >
        {children}
      </Button>

      {reason === undefined ? null : (
        <p id={reasonId} className="text-muted-foreground max-w-48 text-xs">
          {reason}
        </p>
      )}

      {errorMessage === undefined ? null : (
        <p role="alert" className="text-destructive max-w-48 text-xs">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
