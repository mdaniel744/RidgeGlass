import {
  href,
  photo,
  slug,
  available,
  type Catalog,
  type Product,
} from "./model";
export const origin = () => process.env.SITE_ORIGIN || "http://127.0.0.1:4537";
export const publicMode = () => process.env.PUBLIC_SEO === "true";
export const privateRoutes = [
  "admin",
  "account",
  "saved",
  "track",
  "confirmation",
  "checkout",
  "cart",
  "search",
  "compare",
  "api",
];
export function paths(c: Catalog) {
  return [
    "",
    "shop",
    "guides",
    "series",
    ...c.products
      .filter(
        (p) => p.status === "published" && !p.demo && !p.references?.length,
      )
      .map((p) => "products/" + p.slug),
    ...c.categories
      .filter((v) =>
        c.products.some(
          (p) => !p.demo && !p.references?.length && p.category === v.slug,
        ),
      )
      .map((v) => "collections/" + v.slug),
    ...[
      ...new Set(
        c.products
          .filter((p) => !p.demo && !p.references?.length)
          .map((p) => "brands/" + slug(p.brand)),
      ),
    ],
    ...c.content.map((v) => (v.kind === "guide" ? "guides/" + v.slug : v.slug)),
  ];
}
export function structured(p: Product, c: Catalog, offer?: string) {
  const base = origin(),
    cat = c.categories.find((a) => a.slug === p.category)!;
  const selected = p.offers.find((o) => o.id === offer) || p.offers[0];
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      sku: p.sku,
      mpn: p.mpn || undefined,
      description: p.summary,
      url: base + href(p),
      brand: { "@type": "Brand", name: p.brand },
      image: base + photo(p, selected).path,
      offers:
        p.offers.length && !p.references
          ? [...p.offers]
              .sort((a, b) => Number(b === selected) - Number(a === selected))
              .map((o) => ({
                "@type": "Offer",
                url: base + href(p, o),
                sku: o.id,
                priceCurrency: c.settings.currency,
                price: (o.priceCents / 100).toFixed(2),
                availability:
                  "https://schema.org/" +
                  (available(p, o) ? "InStock" : "OutOfStock"),
                itemCondition:
                  "https://schema.org/" +
                  (o.condition === "new" ? "NewCondition" : "UsedCondition"),
              }))
          : undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", "/"],
        [cat.menuLabel, "/collections/" + p.category],
        [p.model, href(p)],
      ].map(([name, item], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: base + item,
      })),
    },
  ];
}
