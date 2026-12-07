import type { Contract } from "@projects/spacetraders-api/query";

export type ContractStatus = "open" | "accepted" | "fulfilled";

export const STATUS_LABELS: Record<ContractStatus, string> = {
  open: "Open",
  accepted: "Accepted",
  fulfilled: "Fulfilled",
};

export function contractStatus(contract: Contract): ContractStatus {
  if (contract.fulfilled) {
    return "fulfilled";
  }

  return contract.accepted ? "accepted" : "open";
}

// Every good delivered in full (a contract with nothing to deliver counts as delivered).
export function allDelivered(contract: Contract): boolean {
  return (contract.terms.deliver ?? []).every((good) => good.unitsFulfilled >= good.unitsRequired);
}
