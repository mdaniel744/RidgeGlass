import { slug, type Product } from "./model";
export const departments = [
  [
    "Monoculars",
    "RG-HIKMICRO-LYNX-LH19-3-0",
    "/collections/thermal-monoculars",
  ],
  ["Binoculars", "RG-PULSAR-MERGER-LRF-XT50", "/shop?group=binoculars"],
  ["Night Vision", "RG-HIKMICRO-ALPEX-4K-A50E", "/shop?group=night-vision"],
  ["Thermal Scopes", "RG-NOCPIX-ACE-H50R", "/collections/thermal-riflescopes"],
  ["Clip-ons", "RG-HIKMICRO-THUNDER-TH35C-3-0", "/shop?group=clip-ons"],
  ["Cameras", "RG-FLIR-M232", "/shop?group=cameras"],
];
export const groups: Record<string, string> = {
  binoculars: "Binoculars",
  "night-vision": "Digital night vision",
  "clip-ons": "Clip-ons",
  cameras: "Cameras",
};
export const inGroup = (key: string, group: string) =>
  !Object.hasOwn(groups, group) ||
  (group === "night-vision"
    ? key === "digital-day-night-scopes" || key === "night-vision-clip-ons"
    : key.endsWith("-" + group));
export const seriesPath = (p: Product) =>
  "/series/" + slug(p.brand) + "-" + slug(p.family);
export const collectionPath = (key: string, brand?: string) =>
  "/collections/" + key + (brand ? "?brand=" + encodeURIComponent(brand) : "");
export function groupSeries(items: Product[]) {
  const groups = new Map<string, Product[]>();
  for (const p of items) {
    const key = seriesPath(p);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  return [...groups.values()];
}
