import { useCallback } from "react";
import type { JSX } from "react";

import { Meter, MeterIndicator, MeterTrack } from "@projects/core-ui/meter";

import { SKILL_NAMES } from "../content/skills";
import type { SkillId } from "../content/skills";
import { formatXp } from "../format";
import { MAX_LEVEL, levelProgress } from "../progression/xp-curve";

const LEVEL_ROW = "flex flex-wrap items-baseline justify-between gap-x-2 text-sm";

type LevelMeterProps = {
  skill: SkillId;
  xp: number;
  // Under an `@container` 2xl wide or more (five meters to a row), the XP goes under the Level,
  // not beside it, so meters side by side line up.
  stacked?: boolean;
};

export function LevelMeter({ skill, xp, stacked = false }: LevelMeterProps): JSX.Element {
  const progress = levelProgress(xp);

  const valueLabel = useCallback(
    (): string =>
      progress.nextLevelXp === null
        ? `Level ${progress.level} (max), ${formatXp(xp)} XP`
        : `Level ${progress.level}, ${formatXp(xp)} of ${formatXp(progress.nextLevelXp)} XP to Level ${progress.level + 1}`,
    [progress.level, progress.nextLevelXp, xp],
  );

  return (
    <Meter
      aria-label={`${SKILL_NAMES[skill]} level`}
      value={progress.level}
      min={1}
      max={MAX_LEVEL}
      getValueLabel={valueLabel}
      className="grid gap-1"
    >
      <div className={stacked ? `${LEVEL_ROW} @2xl:grid @2xl:justify-start` : LEVEL_ROW}>
        <span className="font-semibold">Level {progress.level}</span>

        <span className="text-muted-foreground text-xs tabular-nums">
          {progress.nextLevelXp === null
            ? `${formatXp(xp)} XP`
            : `${formatXp(xp)} / ${formatXp(progress.nextLevelXp)} XP`}
        </span>
      </div>

      {/* The bar shows XP into the Level; the Meter's value stays the Level. */}
      <MeterTrack aria-hidden="true">
        <MeterIndicator fraction={progress.fraction} />
      </MeterTrack>
    </Meter>
  );
}
