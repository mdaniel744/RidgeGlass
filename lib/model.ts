import { z } from "zod";
export const name = z.string().trim().min(1).max(200);
const cents = z.number().int().nonnegative().max(100000000);
export const offerSchema = z
  .object({
    id: name.regex(/^[A-Z0-9-]+$/),
    condition: z.enum(["new", "used"]),
    priceCents: cents.positive(),
    qty: z.number().int().min(0).max(100000),
    warehouse: name,
    demoWarrantyMonths: z.number().int().min(0).max(240),
    notes: name.optional(),
    grade: name.optional(),
    boxContents: z.array(name).optional(),
    requiresUnitPhotos: z.boolean().optional(),
  })
  .refine(
    (o) => o.condition === "new" || (o.qty <= 1 && !!o.notes && !!o.grade),
    "Used offers need condition notes, grade and at most one unit",
  );
export const mediaSchema = z.object({
  sku: name,
  view: name,
  path: name.regex(
    /^\/(?:[\w-]+\.(webp|jpg|png|avif)|catalog-media\/RG-[A-Z0-9-]+)$/,
  ),
  alt: name,
  source: name,
  permission: name,
  demo: z.boolean(),
  offer: name.optional(),
});
export const productSchema = z
  .object({
    sku: name.regex(/^RG-[A-Z0-9-]+$/),
    slug: name.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    name,
    brand: name,
    family: name,
    model: name,
    category: name,
    generation: z.number().int().positive().optional(),
    mpn: z.string().max(200),
    kind: z.enum(["device", "accessory"]),
    demo: z.boolean(),
    references: z
      .array(
        z.object({
          url: z
            .string()
            .regex(/^https:\/\/jagdsaison24\.com\/product\/[a-z0-9-]+\/$/),
          listing: z.url(),
          priceCents: cents.positive().nullable(),
          flags: z.array(z.string()),
          captured: z.iso.date(),
        }),
      )
      .optional(),
    merchantEligible: z.boolean(),
    realCheckout: z.boolean(),
    lifecycle: z.enum(["current", "discontinued"]),
    summary: z.string().trim().min(10).max(3000),
    attributes: z.record(
      name,
      z.union([
        z.boolean(),
        z.number().positive(),
        z.array(z.number().positive()).length(2),
        name,
        z.null(),
      ]),
    ),
    boxContents: z.array(name),
    includedAccessorySkus: z.array(name),
    offers: z.array(offerSchema),
    status: z.enum(["published", "draft", "archived"]).default("published"),
    us: z.boolean().default(true),
    payment: z.boolean().default(true),
    media: z.array(mediaSchema).default([]),
    title: z.string().max(140).default(""),
    description: z.string().max(350).default(""),
    faq: z.string().max(1200).default(""),
    aliases: z.array(name).default([]),
    evidence: z.string().max(500).default(""),
    verified: z.union([z.iso.date(), z.literal("")]).default(""),
    documents: z
      .array(z.object({ title: name, href: name.regex(/^https:\/\//) }))
      .default([]),
    version: z.number().int().default(0),
  })
  .superRefine((p, ctx) => {
    const bad = (message: string) => ctx.addIssue({ code: "custom", message });
    if (!p.demo && !p.references?.length)
      bad("Imported models require a catalog source");
    if (
      p.references?.length &&
      (p.merchantEligible || p.realCheckout || p.demo)
    )
      bad("Reference models are private");
    if (
      p.lifecycle === "discontinued"
        ? p.offers.length
        : !p.offers.length && !p.references?.length
    )
      bad("Check lifecycle and offers");
    for (const [k, v] of Object.entries(p.attributes)) {
      if (v === null) continue;
      if (/Px$|^(opticalZoomX|phoneWidthMm|rangefinderM)$/.test(k)) {
        if (!Array.isArray(v) || (!k.endsWith("Px") && v[0] > v[1]))
          bad("Expected a pair for " + k);
      } else if (
        k === "activeIr"
          ? typeof v !== "boolean"
          : /G$|Mm$|Deg$|Hz$|Hours$|M$|X$|Wh$|Cm$|Count$|^slots$/.test(k)
            ? typeof v !== "number"
            : typeof v !== "string"
      )
        bad("Wrong type for " + k);
    }
    if (Number(p.attributes.horizontalFovDeg) >= 180)
      bad("Invalid horizontal angle");
  });
export const fitSchema = z.object({
  deviceSku: name,
  accessorySku: name,
  status: z.enum(["compatible", "incompatible"]),
  basis: name,
});
export const settingsSchema = z.object({
  brand: name,
  currency: z.enum(["USD", "EUR"]).default("USD"),
  standardCents: cents,
  standardFreeFromCents: cents,
  expressCents: cents,
  demoTaxBps: cents.max(10000),
  standardReturnDays: cents.max(365),
  featured: z.array(name).length(4).default([]),
  promo: z
    .string()
    .regex(/^[A-Z0-9-]{0,20}$/)
    .default(""),
  discount: cents.default(0),
});
export const categorySchema = z.object({
  slug: name,
  menuLabel: name,
  name,
  kind: z.enum(["device", "accessory"]),
  department: name,
});
export type Product = z.infer<typeof productSchema>;
export type Offer = z.infer<typeof offerSchema>;
export type Fit = z.infer<typeof fitSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Content = {
  slug: string;
  title: string;
  body: string;
  links: string[];
  kind: "guide" | "policy";
};
export type Catalog = {
  products: Product[];
  categories: Category[];
  fits: Fit[];
  settings: Settings;
  content: Content[];
};
export const lineSchema = z.object({
  id: name,
  qty: z.number().int().positive().max(100),
  price: cents,
  parent: name.optional(),
  width: z.number().positive().optional(),
});
export type Line = z.infer<typeof lineSchema>;
export type Basket = {
  lines: Line[];
  saved: string[];
  compare: string[];
  express: boolean;
  code: string;
};
export const blank = (): Basket => ({
  lines: [],
  saved: [],
  compare: [],
  express: false,
  code: "",
});
export const states =
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(
    " ",
  );
export const address = z.object({
  fullName: name.min(2),
  street: name.min(3),
  unit: z.string().max(100).default(""),
  city: name.min(2),
  state: z.enum(states),
  zip: name.regex(/^\d{5}(-\d{4})?$/).refine((v) => !v.startsWith("000")),
  country: z.literal("US"),
});
export const purchase = z.object({
  email: z.email().max(180).toLowerCase(),
  shipping: address,
  billing: address.optional(),
  attempt: z.uuid(),
  decline: z.boolean(),
  total: z.number().int().positive(),
  lines: z.array(lineSchema).min(1),
});
export type Order = {
  id: string;
  email: string;
  shipping: z.infer<typeof address>;
  billing: z.infer<typeof address>;
  lines: (Line & {
    name: string;
    sku: string;
    condition: string;
    notes?: string;
    warranty: number;
    warehouse: string;
  })[];
  status: string;
  created: string;
  tracking: string;
  totals: ReturnType<typeof total>;
  terms: Settings;
  policies: Content[];
  express: boolean;
};
export const money = (n: number, currency = "EUR") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    n / 100,
  );
export const dollars = (n: number) => money(n);
export function priceBounds(p: Product) {
  const prices = p.offers.length
    ? p.offers.map((o) => o.priceCents)
    : (p.references || []).flatMap((r) =>
        r.priceCents === null ? [] : [r.priceCents],
      );
  return prices.length ? [Math.min(...prices), Math.max(...prices)] : [];
}
export function priceText(p: Product, o?: Offer) {
  const [min, max] = priceBounds(p);
  if (o) return money(o.priceCents);
  return min === undefined
    ? "Price on request"
    : min === max
      ? money(min)
      : money(min) + " – " + money(max);
}
export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const href = (p: Product, o?: Offer) =>
  "/products/" + p.slug + (o ? "?offer=" + o.id : "");
export const available = (p: Product, o?: Offer) =>
  p.status === "published" &&
  p.lifecycle === "current" &&
  p.us &&
  p.payment &&
  !!o?.qty;
export function total(sub: number, s: Settings, express = false, code = "") {
  const discount = code && code === s.promo ? Math.min(s.discount, sub) : 0;
  const items = sub - discount,
    delivery = !sub
      ? 0
      : express
        ? s.expressCents
        : items >= s.standardFreeFromCents
          ? 0
          : s.standardCents,
    tax = Math.round((items * s.demoTaxBps) / 10000);
  return { sub, discount, delivery, tax, total: items + delivery + tax };
}
export function fit(fits: Fit[], device: string, part: string) {
  const v =
    fits.find((f) => f.deviceSku === device && f.accessorySku === part)
      ?.status || "unknown";
  return v;
}
export const fieldWidth = (deg: number, distance: number) =>
  2 * distance * Math.tan((deg * Math.PI) / 360);
export const specNames: Record<string, string> = {
  series: "Series",
  deviceType: "Device type",
  sensorPx: "Sensor resolution",
  protection: "Ingress protection",
  screen: "Display type",
  focalLengthMm: "Focal length",
  horizontalFovDeg: "Horizontal view",
  baseMagnificationX: "Starting magnification",
  refreshHz: "Refresh rate",
  runtimeHours: "Runtime",
  weightG: "Weight",
  activeIr: "Active infrared",
  statedViewingM: "Viewing distance",
  videoPx: "Recording resolution",
  displayPx: "Display resolution",
  rangefinderM: "Rangefinder",
  opticalZoomX: "Optical zoom",
  objectiveDiameterMm: "Objective diameter",
  bodyStyle: "Body style",
  eyeReliefMm: "Eye relief",
  capacityWh: "Capacity",
  slots: "Charging slots",
  acceptsSku: "Accepts",
  connector: "Connector",
  finish: "Finish",
  maxHeightCm: "Maximum height",
  thread: "Thread",
  phoneWidthMm: "Phone width with case",
  clothCount: "Cloths",
};
export const details: Record<string, string> = {
  sensorPx: "Pixels that capture thermal detail",
  horizontalFovDeg: "Scene angle at starting magnification",
  baseMagnificationX: "Initial view before digital zoom",
  refreshHz: "Updates per second",
  displayPx: "Pixels seen in the viewfinder",
  videoPx: "Pixels saved in each frame",
  rangefinderM: "Distance the meter can measure",
  statedViewingM: "Stated viewing limit, independent of measurement",
  opticalZoomX: "Magnification adjusted by the lenses",
  eyeReliefMm: "Distance from eye to eyepiece for the full view",
  runtimeHours: "Illustrative duration per charge",
  focalLengthMm: "Lens focal length",
  activeIr: "Built-in infrared illumination",
};
export function spec(
  k: string,
  v: Product["attributes"][string] | undefined,
  imperial = false,
) {
  if (v == null) return v === undefined ? "Not applicable" : "Not supplied";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  const [mul, unit]: [number, string] = k.endsWith("Mm")
    ? imperial
      ? [1 / 25.4, " in"]
      : [1, " mm"]
    : k.endsWith("Cm")
      ? imperial
        ? [1 / 2.54, " in"]
        : [1, " cm"]
      : k.endsWith("G")
        ? imperial
          ? [1 / 28.349523125, " oz"]
          : [1, " g"]
        : k.endsWith("M")
          ? imperial
            ? [1 / 0.3048, " ft"]
            : [1, " m"]
          : [
              1,
              (
                {
                  horizontalFovDeg: "°",
                  baseMagnificationX: "×",
                  opticalZoomX: "×",
                  refreshHz: " Hz",
                  runtimeHours: " h",
                  capacityWh: " Wh",
                } as Record<string, string>
              )[k] || "",
            ];
  return (
    (Array.isArray(v) ? v : [v])
      .map((n) => (typeof n === "number" ? +(n * mul).toFixed(2) : n))
      .join(k.endsWith("Px") ? " × " : "–") + unit
  );
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function near(a: string, b: string) {
  if (a.length < 4 || /\d/.test(a) || Math.abs(a.length - b.length) > 1)
    return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    a.slice(i) === b.slice(i + 1) ||
    a.slice(i + 1) === b.slice(i) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}
export function search(list: Product[], query: string) {
  const q = norm(query);
  if (!q) return query.trim() ? [] : list;
  return list
    .map((p) => {
      const exact = [
        p.sku,
        p.mpn,
        p.model,
        ...p.aliases,
        ...p.offers.map((o) => o.id),
      ].map(norm);
      const words = [
        p.name,
        p.category,
        p.brand,
        p.family,
        p.kind === "device" ? "optics" : "accessories",
        ...p.aliases,
      ]
        .join(" ")
        .toLowerCase()
        .split(/[^a-z0-9]+/);
      const score = exact.includes(q)
        ? 10
        : exact.some((s) => s.includes(q))
          ? 7
          : words.join("").includes(q)
            ? 5
            : query
                  .toLowerCase()
                  .split(/[^a-z0-9]+/)
                  .filter(Boolean)
                  .every((w) =>
                    words.some((t) => t.startsWith(w) || near(w, t)),
                  )
              ? 2
              : 0;
      return { p, score };
    })
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.p);
}
export function offerOf(products: Product[], id: string) {
  const p = products.find((p) => p.offers.some((o) => o.id === id));
  return { p, o: p?.offers.find((o) => o.id === id) };
}
export const bySku = (c: Catalog, sku: string) =>
  c.products.find((p) => p.sku === sku);
export function photo(p: Product, o?: Offer) {
  return (
    p.media.find(
      (m) => m.offer === (o?.condition === "used" ? o.id : undefined),
    ) || p.media[0]
  );
}
export const compareUrl = (keys: string[]) =>
  "/compare?models=" + keys.join(",");
export const sampleModels = [
  "RG-HIKMICRO-LYNX-LH19-3-0",
  "RG-HIKMICRO-LYNX-LH25-3-0",
];
export function labels(p: Product, o: Offer | undefined, c: Catalog) {
  const entries: Record<string, string> = {
    brand: p.brand,
    family: p.family,
    category:
      c.categories.find((q) => q.slug === p.category)?.menuLabel || p.category,
    condition: !o ? "Unspecified" : o.condition === "new" ? "New" : "Used",
    stock: p.references
      ? o
        ? "Listed price"
        : "Inquiry"
      : available(p, o)
        ? "In stock"
        : "Unavailable",
    price: (() => {
      const price = o?.priceCents ?? priceBounds(p)[0];
      return price == null
        ? "Price on request"
        : price < 100000
          ? "Under €1,000"
          : price < 200000
            ? "€1,000 – €1,999"
            : price < 400000
              ? "€2,000 – €3,999"
              : "€4,000+";
    })(),
  };
  for (const [k, v] of Object.entries(p.attributes))
    if (k !== "series" && k !== "deviceType")
      entries[k] =
        k === "rangefinderM"
          ? v === null
            ? "Not supplied"
            : "Yes"
          : spec(k, v);
  if (p.kind === "accessory") {
    entries.purpose = entries.category;
    entries.fits = c.fits
      .filter((f) => f.accessorySku === p.sku && f.status === "compatible")
      .map((f) => bySku(c, f.deviceSku))
      .filter((p) => !!p)
      .map((p) => p.model + (p.generation ? " · Gen " + p.generation : ""))
      .join("|");
  }
  return entries;
}
export function matches(
  keys: Record<string, string>,
  filters: Record<string, string[]>,
  skip = "",
) {
  return Object.entries(filters).every(
    ([k, v]) =>
      k === skip ||
      !v.length ||
      v.some((val) => keys[k]?.split("|").includes(val)),
  );
}
