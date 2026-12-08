import { useMemo } from "react";
import type { ReactElement } from "react";

import type { FactionSymbol } from "@projects/spacetraders-api/query";

import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";
import { formatDeadline } from "../time/format-deadline";

// Every faction symbol: a waypoint the game charted at the start names its faction as the
// charter. Typed against the generated symbols, so a new faction is a type error here.
const FACTION_SYMBOLS = {
  COSMIC: true,
  VOID: true,
  GALACTIC: true,
  QUANTUM: true,
  DOMINION: true,
  ASTRO: true,
  CORSAIRS: true,
  OBSIDIAN: true,
  AEGIS: true,
  UNITED: true,
  SOLITARY: true,
  COBALT: true,
  OMEGA: true,
  ECHO: true,
  LORDS: true,
  CULT: true,
  ANCIENTS: true,
  SHADOW: true,
  ETHEREAL: true,
} as const satisfies Record<FactionSymbol, true>;

function isFaction(symbol: string): boolean {
  return Object.hasOwn(FACTION_SYMBOLS, symbol);
}

function AgentLink({ agentSymbol }: { agentSymbol: string }): ReactElement {
  const agentPath = useMemo((): StPath => ({ to: "agent", agentSymbol }), [agentSymbol]);

  return <StLink path={agentPath}>{agentSymbol}</StLink>;
}

type ChartedByProps = { charter: string; submittedOn: string | undefined };

// Who charted a waypoint and when, in local date and time: an agent as a link to it, a faction
// (the game's own charts) by name.
export function ChartedBy({ charter, submittedOn }: ChartedByProps): ReactElement {
  return (
    <p className="text-muted-foreground text-xs">
      Charted by {isFaction(charter) ? charter : <AgentLink agentSymbol={charter} />}
      {submittedOn === undefined ? null : ` on ${formatDeadline(submittedOn, { withTime: true })}`}
    </p>
  );
}
