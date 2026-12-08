import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Meter } from "@projects/core-ui/meter";
import { getConstructionOptions } from "@projects/spacetraders-api/query";
import type { ConstructionMaterial } from "@projects/spacetraders-api/query";

import { publicQuery } from "../ui/public-query";

type ConstructionPanelProps = { systemSymbol: string; waypointSymbol: string };

// An unfinished waypoint's materials, each delivered/required, and how many are done. Progress
// changes as players deliver, so it isn't cached for the hour like the gate's connections.
export function ConstructionPanel({
  systemSymbol,
  waypointSymbol,
}: ConstructionPanelProps): ReactElement {
  const constructionQuery = useQuery(
    publicQuery(getConstructionOptions({ path: { systemSymbol, waypointSymbol } })),
  );

  const materials = constructionQuery.data?.data.materials;

  const done = materials?.filter((material) => material.fulfilled >= material.required).length;

  return (
    <section aria-labelledby="construction-heading" className="flex flex-col gap-2">
      <h2 id="construction-heading" className="text-sm font-medium">
        Construction
      </h2>

      {constructionQuery.isError ? (
        <p role="alert" className="text-sm">
          Construction unavailable
        </p>
      ) : materials === undefined ? (
        <p className="text-muted-foreground text-xs">Loading construction...</p>
      ) : (
        <>
          <p className="text-xs">
            {done} of {materials.length} materials delivered
          </p>

          <ul className="flex flex-col gap-3">
            {materials.map((material) => (
              <Material key={material.tradeSymbol} material={material} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Material({ material }: { material: ConstructionMaterial }): ReactElement {
  const { tradeSymbol, fulfilled, required } = material;

  return (
    <li className="flex flex-col gap-1 text-sm">
      <div className="flex justify-between gap-2">
        <span>{tradeSymbol}</span>

        <span>
          {fulfilled}/{required}
        </span>
      </div>

      <Meter aria-label={tradeSymbol} value={fulfilled} max={Math.max(required, 1)} />
    </li>
  );
}
