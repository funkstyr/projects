import type { ReactElement, ReactNode } from "react";

import { Button } from "@projects/core-ui/button";

type ActionButtonProps = {
  disabled: boolean;
  pending: boolean;
  errorMessage: string | undefined;
  onClick: () => void;
  children: ReactNode;
};

// A ship action with its failure shown right under it.
export function ActionButton({
  disabled,
  pending,
  errorMessage,
  onClick,
  children,
}: ActionButtonProps): ReactElement {
  return (
    <div className="flex flex-col gap-1">
      <Button type="button" size="sm" disabled={disabled || pending} onClick={onClick}>
        {children}
      </Button>

      {errorMessage === undefined ? null : (
        <p role="alert" className="text-destructive max-w-48 text-xs">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
