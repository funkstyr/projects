import type { RoomKindModule } from "@projects/room-protocol/room-kind";

import type { Problem } from "./_problems";

// The kind's module with its reducer watched: a vacate that reaches the
// reducer while its Player is online is a problem. Checked as the step runs,
// not when its event is broadcast: a Player whose grace ran out may be back
// online by the time the step's write lands, and that's fair.
export function vacateChecked(
  module: RoomKindModule,
  online: () => ReadonlySet<string>,
  problems: Array<Problem>,
): RoomKindModule {
  const { reducer } = module;

  return {
    ...module,
    reducer: {
      ...reducer,
      handle(state, intent, ctx) {
        if (intent.kind === "royalty.vacate" && online().has(intent.payload.userId)) {
          problems.push({
            rule: "vacate-online",
            detail: `${intent.payload.userId}'s Seat was vacated while they were online`,
          });
        }

        return reducer.handle(state, intent, ctx);
      },
    },
  };
}
