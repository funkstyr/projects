import { lazy, useCallback, useMemo } from "react";
import type { CSSProperties, ReactElement } from "react";

import { useStNavigate } from "../nav/link-context";
import { ChartFrame } from "../ui/chart-frame";
import { PlotSlot } from "../ui/plot-slot";
import { GALAXY_COLORS, galaxyPoints } from "./galaxy-points";
import type { GalaxyRow } from "./galaxy-rows";

const GalaxyMapPlot = lazy(() =>
  import("./galaxy-map-plot").then((module) => ({ default: module.GalaxyMapPlot })),
);

const SYSTEM_SWATCH: CSSProperties = { background: GALAXY_COLORS.system };
const HQ_SWATCH: CSSProperties = { background: GALAXY_COLORS.hq };
const SHIP_SWATCH: CSSProperties = { borderColor: GALAXY_COLORS.ships };

const TITLE = "Galaxy map";

type GalaxyMapProps = {
  rows: ReadonlyArray<GalaxyRow>;
  hqSymbol: string | undefined;
};

// The Galaxy table's loaded systems at their coordinates: the HQ marked, rings where your
// ships are. A click (or Enter on the focused mark) opens the system. Nothing until one loads.
export function GalaxyMap({ rows, hqSymbol }: GalaxyMapProps): ReactElement | null {
  const points = useMemo(() => galaxyPoints(rows, hqSymbol), [rows, hqSymbol]);

  const navigate = useStNavigate();

  const open = useCallback(
    (systemSymbol: string) => navigate({ to: "system", systemSymbol }),
    [navigate],
  );

  if (points.systems.length === 0) {
    return null;
  }

  const shipCount = points.ships.length;
  const shipText = `Your ships (${shipCount} ${shipCount === 1 ? "system" : "systems"})`;
  const description = `${points.systems.length} known systems by coordinates; the HQ marked, rings where your ships are`;

  return (
    <ChartFrame title={TITLE} description={description}>
      <PlotSlot aspectRatio={1.5}>
        <GalaxyMapPlot points={points} title={TITLE} description={description} onOpen={open} />
      </PlotSlot>

      <ul
        aria-label="Legend"
        className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs"
      >
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block size-2.5 rounded-full"
            style={SYSTEM_SWATCH}
          />
          Known systems ({points.systems.length})
        </li>

        {points.hq.map((point) => (
          <li key={point.systemSymbol} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-3 rounded-full"
              style={HQ_SWATCH}
            />
            HQ ({point.systemSymbol})
          </li>
        ))}

        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded-full border-2"
            style={SHIP_SWATCH}
          />
          {shipText}
        </li>
      </ul>
    </ChartFrame>
  );
}
