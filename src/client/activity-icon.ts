import { Brush, ClipboardList, CloudFog, Construction, Lamp, PawPrint, TreeDeciduous, Truck, Waves, type LucideIcon } from "lucide-react";
import services from "../shared/services.json";

// The picture beside an activity's name, by the `icon` its service carries. Anything else, such as a visit filed for a
// service the form no longer offers, takes the plain one.
const ICONS: Record<string, LucideIcon> = {
  truck: Truck, fog: CloudFog, paw: PawPrint, lamp: Lamp, road: Construction, grass: Brush, tree: TreeDeciduous, water: Waves,
};
export const activityIcon = (id: number) => ICONS[services.find((s) => s.id === id)?.icon ?? ""] ?? ClipboardList;
