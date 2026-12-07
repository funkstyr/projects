import type { JSX } from "react";

import { Button } from "@projects/core-ui/button";
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
} from "@projects/core-ui/progress";

import { getAction } from "../content/catalog";
import { completionProgress, isFight } from "../engine/engine";
import type { ActiveAction, Save, StopReason } from "../engine/engine";
import { ActionIcon } from "../icons/item-icon";
import { SkillIcon } from "../icons/skill-icon";
import { useNow } from "../use-now";
import { activeActionName } from "./active-action-name";
import { stopReasonLabel } from "./stop-reason-label";

type ActiveActionBarProps = {
  activeAction: ActiveAction | null;
  save: Save;
  stopReason: StopReason | null;
  onStop: () => void;
};

export function ActiveActionBar({
  activeAction,
  save,
  stopReason,
  onStop,
}: ActiveActionBarProps): JSX.Element {
  const now = useNow(activeAction !== null);

  if (activeAction === null) {
    return (
      <output className="border-border text-muted-foreground block min-w-0 flex-1 rounded-md border p-2 text-sm md:p-3">
        {stopReason === null ? null : (
          <strong className="text-foreground font-medium">{stopReasonLabel(stopReason)} </strong>
        )}
        Pick an Action to start training.
      </output>
    );
  }

  const percent = Math.round(completionProgress(activeAction, save, now) * 100);

  return (
    <section className="border-primary bg-primary/5 flex min-w-0 flex-1 items-center gap-3 rounded-md border p-2 md:gap-4 md:p-3">
      {isFight(activeAction) ? (
        <SkillIcon skill="melee" className="size-6 shrink-0 md:size-8" />
      ) : (
        <ActionIcon
          action={getAction(activeAction.actionId)}
          className="size-6 shrink-0 md:size-8"
        />
      )}

      <Progress value={percent} className="min-w-0 flex-1">
        <ProgressLabel className="block truncate">
          Active Action: {activeActionName(activeAction)}
        </ProgressLabel>

        <ProgressTrack className="h-2 rounded-full">
          <ProgressIndicator className="rounded-full" />
        </ProgressTrack>
      </Progress>

      <Button type="button" variant="outline" size="sm" onClick={onStop}>
        Stop
      </Button>
    </section>
  );
}
