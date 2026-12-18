import type { Catalog } from "./model";
export function csvRows(c: Catalog, raw: string) {
  const seen = new Set<string>();
  return raw
    .trim()
    .split(/\r?\n/)
    .filter((r, i) => i || r.trim() !== "offer,priceCents,stock")
    .map((row) => {
      const [id, price, qty, ...more] = row
        .trim()
        .split(",")
        .map((x) => x.trim());
      const p = c.products.find((p) => p.offers.some((o) => o.id === id)),
        o = p?.offers.find((o) => o.id === id);
      const error =
        !p || !o
          ? "Unknown offer"
          : seen.has(id)
            ? "Duplicate offer"
            : more.length ||
                !/^\d+$/.test(price) ||
                +price < 1 ||
                +price > 100000000
              ? "Check price in cents"
              : !/^\d+$/.test(qty) ||
                  +qty > (o.condition === "used" ? 1 : 100000)
                ? "Invalid quantity"
                : "";
      seen.add(id);
      return { id, sku: p?.sku || "", price: +price, qty: +qty, error };
    });
}
