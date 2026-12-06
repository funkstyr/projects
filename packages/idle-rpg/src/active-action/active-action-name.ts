import { getAction } from "../content/catalog";
import { getMob } from "../content/mobs";
import { isFight } from "../engine/engine";
import type { ActiveAction } from "../engine/engine";

// What the Active Action is called on screen: its Action's name, or "Fight <Mob>".
export function activeActionName(active: ActiveAction): string {
  return isFight(active) ? `Fight ${getMob(active.mob).name}` : getAction(active.actionId).name;
}
