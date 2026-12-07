import { useCallback } from "react";
import type { ReactElement } from "react";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@projects/core-ui/alert-dialog";
import { Badge } from "@projects/core-ui/badge";
import { Button } from "@projects/core-ui/button";

import type { AgentRow } from "../session/session-store";

// Coarse pointers (phones) get a 44px tap target.
const TAP = "pointer-coarse:min-h-11";

type Props = {
  agent: AgentRow;
  active: boolean;
  wiped: boolean;
  onSwitch: (symbol: string) => void;
  onForget: (symbol: string) => void;
  onDisconnect: () => void;
};

// One saved agent: its reset, Active / Wiped badges, and what can be done with it.
export function SavedAgentRow({
  agent,
  active,
  wiped,
  onSwitch,
  onForget,
  onDisconnect,
}: Props): ReactElement {
  const { id } = agent;

  const switchTo = useCallback(() => onSwitch(id), [id, onSwitch]);

  const forget = useCallback(() => onForget(id), [id, onForget]);

  return (
    <li
      aria-label={id}
      className="flex flex-wrap items-center justify-between gap-2 border-b py-3 last:border-b-0"
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-medium">{id}</span>

          {active ? <Badge>Active</Badge> : null}

          {wiped ? <Badge variant="destructive">Wiped</Badge> : null}
        </div>

        <span className="text-muted-foreground text-xs">Reset {agent.resetDate}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {active || wiped ? null : (
          <Button type="button" className={TAP} aria-label={`Switch to ${id}`} onClick={switchTo}>
            Switch
          </Button>
        )}

        {active ? (
          <Button
            type="button"
            variant="outline"
            className={TAP}
            aria-label={`Disconnect ${id}`}
            onClick={onDisconnect}
          >
            Disconnect
          </Button>
        ) : null}

        <AlertDialog>
          <AlertDialogTrigger variant="outline" className={TAP} aria-label={`Forget ${id}`}>
            Forget
          </AlertDialogTrigger>

          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Forget {id}?</AlertDialogTitle>

              <AlertDialogDescription>
                {`Forget agent ${id}? Its token is removed from this browser.`}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>
              <AlertDialogClose>Keep it</AlertDialogClose>

              <AlertDialogClose
                variant="destructive"
                value="confirm"
                aria-label="Forget agent"
                action={forget}
              >
                Forget
              </AlertDialogClose>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}
