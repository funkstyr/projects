import type { ReactElement } from "react";

import type { Ship } from "@projects/spacetraders-api/query";

import { useCountdown } from "../time/use-countdown";
import { STATUS_LABELS } from "./ship-labels";
import { WaypointLink } from "./waypoint-link";

type NavPanelProps = { ship: Ship; onArrive: () => void };

// Status and location; while in transit, a countdown to arrival that calls onArrive once.
export function NavPanel({ ship, onArrive }: NavPanelProps): ReactElement {
  const { nav } = ship;

  const arrival = nav.status === "IN_TRANSIT" ? nav.route.arrival : undefined;
  const countdown = useCountdown(arrival, onArrive);

  return (
    <section aria-label="Navigation" className="flex flex-col gap-1 text-sm">
      <p className="font-medium">{STATUS_LABELS[nav.status]}</p>

      <p className="text-muted-foreground">
        {nav.status === "IN_TRANSIT" ? "Bound for " : "At "}

        <WaypointLink systemSymbol={nav.systemSymbol} waypointSymbol={nav.waypointSymbol} />

        {` (${nav.flightMode})`}
      </p>

      {/* Past the arrival the server's status still reads in transit until the refetch lands. */}
      {arrival === undefined ? null : (
        <p>{countdown.done ? "Arrived" : `Arrives in ${countdown.label}`}</p>
      )}
    </section>
  );
}
