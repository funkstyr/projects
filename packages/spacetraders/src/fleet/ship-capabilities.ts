import type {
  Ship,
  ShipModule,
  ShipMount,
  ShipRefineData,
  WaypointType,
} from "@projects/spacetraders-api/query";

// The mining actions a ship's mounts and modules allow, in this order.
export type Capability = "survey" | "extract" | "siphon" | "refine";

export type RefineProduct = NonNullable<ShipRefineData["body"]>["produce"];

const ORDER: ReadonlyArray<Capability> = ["survey", "extract", "siphon", "refine"];

export const CAPABILITY_LABELS = {
  survey: "Survey",
  extract: "Extract",
  siphon: "Siphon",
  refine: "Refine",
} as const satisfies Record<Capability, string>;

const MOUNT_CAPABILITIES = new Map<ShipMount["symbol"], Capability>([
  ["MOUNT_SURVEYOR_I", "survey"],
  ["MOUNT_SURVEYOR_II", "survey"],
  ["MOUNT_SURVEYOR_III", "survey"],
  ["MOUNT_MINING_LASER_I", "extract"],
  ["MOUNT_MINING_LASER_II", "extract"],
  ["MOUNT_MINING_LASER_III", "extract"],
  ["MOUNT_GAS_SIPHON_I", "siphon"],
  ["MOUNT_GAS_SIPHON_II", "siphon"],
  ["MOUNT_GAS_SIPHON_III", "siphon"],
]);

const METALS: ReadonlyArray<RefineProduct> = [
  "IRON",
  "COPPER",
  "SILVER",
  "GOLD",
  "ALUMINUM",
  "PLATINUM",
  "URANITE",
  "MERITIUM",
];

// What each refinery module makes. The micro refinery is taken to refine ores like the ore
// refinery: the API publishes no product list per module.
const REFINERY_PRODUCTS = new Map<ShipModule["symbol"], ReadonlyArray<RefineProduct>>([
  ["MODULE_ORE_REFINERY_I", METALS],
  ["MODULE_MICRO_REFINERY_I", METALS],
  ["MODULE_FUEL_REFINERY_I", ["FUEL"]],
]);

const ASTEROIDS: ReadonlySet<WaypointType> = new Set([
  "ASTEROID",
  "ENGINEERED_ASTEROID",
  "ASTEROID_FIELD",
]);

// The products the ship's refineries can make, each once; empty without a refinery.
export function refineProducts(ship: Ship): ReadonlyArray<RefineProduct> {
  const products = new Set(ship.modules.flatMap((m) => REFINERY_PRODUCTS.get(m.symbol) ?? []));

  return [...products];
}

// The mining actions the ship has, each once, in a fixed order.
export function shipCapabilities(ship: Ship): ReadonlyArray<Capability> {
  const has = new Set(ship.mounts.flatMap((m) => MOUNT_CAPABILITIES.get(m.symbol) ?? []));

  if (refineProducts(ship).length > 0) {
    has.add("refine");
  }

  return ORDER.filter((capability) => has.has(capability));
}

// The type of the waypoint the ship is at: its route's destination, once it has arrived there.
function waypointType(ship: Ship): WaypointType | undefined {
  const { destination } = ship.nav.route;

  return destination.symbol === ship.nav.waypointSymbol ? destination.type : undefined;
}

// Why the ship can't run `action` now, or undefined when it can. `coolingDown`: the ship's
// cooldown hasn't ended (the caller's clock). Survey, Extract and Siphon run in orbit at the
// right kind of waypoint; Extract and Siphon need room in the hold; Refine only needs to be out
// of transit and cooled down.
export function actionBlock(
  ship: Ship,
  action: Capability,
  coolingDown: boolean,
): string | undefined {
  const { status } = ship.nav;

  if (status === "IN_TRANSIT") {
    return "In transit";
  }

  if (action !== "refine") {
    if (status !== "IN_ORBIT") {
      return "Not in orbit";
    }

    const type = waypointType(ship);

    if (action === "siphon" ? type !== "GAS_GIANT" : type === undefined || !ASTEROIDS.has(type)) {
      return action === "siphon" ? "Not at a gas giant" : "Not at an asteroid";
    }
  }

  if (coolingDown) {
    return "Cooling down";
  }

  const fills = action === "extract" || action === "siphon";

  return fills && ship.cargo.units >= ship.cargo.capacity ? "Hold full" : undefined;
}
