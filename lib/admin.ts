import {
  type Actor,
  type Store,
  check,
  validate,
  unique,
  type Inquiry,
} from "./db";
import {
  productSchema,
  fitSchema,
  settingsSchema,
  name,
  type Product,
  type Catalog,
} from "./model";
import { z } from "zod";
export function exclusions(p: Product) {
  return [
    p.demo && "Fictional catalog",
    p.references?.length && "Reference listing only",
    p.status !== "published" && p.status,
    p.lifecycle !== "current" && "Support only",
    !p.us && "US sales disabled",
    (!p.payment || !p.realCheckout) && "No live payment",
    !p.merchantEligible && "Channel disabled",
    (!p.verified || !p.evidence) && "US policy and identifiers unverified",
    !p.media.length && "Missing media",
    p.media.some(
      (m) =>
        m.sku !== p.sku ||
        (!m.path.startsWith("/" + p.sku + "-") &&
          m.path !== "/catalog-media/" + p.sku),
    ) && "Media SKU mismatch",
    !p.offers.some((o) => o.qty) && "Unavailable",
    /riflescope|firearm|gun sight/i.test(p.category + " " + p.name) &&
      "Restricted scope or sight",
  ].filter(Boolean) as string[];
}
export function report(s: Store, user: Actor) {
  check(user.role === "admin", "Admin access required", 403);
  const c = s.catalog(true);
  return {
    catalog: c,
    orders: s.orders(),
    inquiries: s.all<Inquiry>("inquiry").reverse(),
    events: s.rows<{
      at: string;
      action: string;
      subject: string;
      reason: string;
    }>(
      "SELECT at,action,subject,reason FROM events ORDER BY seq DESC LIMIT 150",
    ),
    issues: c.products.map((p) => ({ sku: p.sku, reasons: exclusions(p) })),
  };
}
export type Dashboard = ReturnType<typeof report>;
import { csvRows } from "./csv";
export function manage(s: Store, user: Actor, raw: unknown) {
  check(user.role === "admin", "Admin access required", 403);
  const { op, data, reason } = z
    .object({
      op: name,
      data: z.unknown(),
      reason: z.string().max(300).default(""),
    })
    .parse(raw);
  return s.tx(() => {
    const c = s.catalog(true);
    let subject = op;
    if (op === "model") {
      const p = productSchema.parse(data),
        old = c.products.find((v) => v.sku === p.sku);
      check(
        !(old && z.object({ fresh: z.boolean().optional() }).parse(data).fresh),
        "This SKU is already in use.",
      );
      check(
        !old || old.version === p.version,
        "This model changed. Reload before editing.",
        409,
      );
      check(
        !s.get("redirect", p.slug) || s.get("redirect", p.slug) === p.sku,
        "Slug is reserved by another model.",
      );
      const models = c.products.filter((v) => v.sku !== p.sku).concat(p);
      validate(models, c.fits, c.categories);
      for (const o of old?.offers || [])
        check(
          p.offers.some((n) => n.id === o.id && n.condition === o.condition) ||
            !s.orders().some((x) => x.lines.some((l) => l.id === o.id)),
          "Keep ordered offer IDs and conditions for returns. Archive the model instead.",
        );
      for (const o of p.offers) {
        const delta =
          o.qty - (old?.offers.find((v) => v.id === o.id)?.qty || 0);
        if (delta) {
          check(reason.trim(), "Enter an inventory adjustment reason.");
          s.log(user.id, "Stock " + delta, o.id, reason);
        }
      }
      if (old && p.slug !== old.slug) s.put("redirect", old.slug, p.sku);
      p.version++;
      s.put("product", p.sku, p);
      subject = p.sku;
    } else if (op === "fit") {
      const f = fitSchema.parse(data);
      subject = f.deviceSku + "/" + f.accessorySku;
      validate(
        c.products,
        c.fits
          .filter(
            (a) =>
              a.deviceSku !== f.deviceSku || a.accessorySku !== f.accessorySku,
          )
          .concat(f),
        c.categories,
      );
      s.put("fit", subject, f);
    } else if (op === "settings") {
      const v = settingsSchema.parse(data);
      unique(v.featured);
      check(
        v.featured.every((k) =>
          c.products.some(
            (p) =>
              p.sku === k &&
              p.status === "published" &&
              p.lifecycle === "current",
          ),
        ),
        "Choose four current, published models.",
      );
      s.put("settings", "current", v);
      s.put("promotion", "current", {
        code: v.promo,
        discountCents: v.discount,
      });
    } else if (op === "content") {
      const v = z
          .object({
            slug: name,
            title: name,
            body: z.string().trim().min(10).max(15000),
          })
          .parse(data),
        old = c.content.find((q) => q.slug === v.slug);
      check(old, "Page not found");
      s.put("content", v.slug, { ...old, ...v });
      subject = v.slug;
    } else if (op === "inquiry") {
      const id = name.parse(data),
        v = s.get<Inquiry>("inquiry", id);
      check(v, "Inquiry missing");
      s.put("inquiry", id, {
        ...v,
        status: v.status === "Open" ? "Resolved" : "Open",
      });
      subject = id;
    } else if (op === "csv") {
      const rows = csvRows(c, z.string().min(1).parse(data));
      check(
        rows.length && rows.every((r) => !r.error) && reason.trim(),
        "Resolve row errors and enter a reason.",
      );
      for (const r of rows) {
        const p = s.get<Product>("product", r.sku)!,
          o = p.offers.find((o) => o.id === r.id)!;
        o.priceCents = r.price;
        s.put("product", p.sku, p);
        s.stock(user.id, p.sku, r.id, r.qty - o.qty, reason);
      }
    } else check(false, "Unknown action");
    s.log(user.id, op, subject, reason);
  });
}
export function xml(c: Catalog, preview = false) {
  const escape = (v: string) =>
    v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const origin = process.env.SITE_ORIGIN || "http://127.0.0.1:4537";
  return (
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Local review</title><link>' +
    escape(origin) +
    "</link><description>No submission</description>" +
    c.products
      .filter((p) =>
        preview
          ? p.status === "published" && p.lifecycle === "current"
          : !exclusions(p).length,
      )
      .flatMap((p) =>
        p.offers.map((o) => {
          const fields = {
            id: o.id,
            title: p.name,
            description: p.summary,
            brand: p.brand,
            condition: o.condition,
            price: (o.priceCents / 100).toFixed(2) + " " + c.settings.currency,
            availability:
              !p.references && o.qty && p.payment && p.us
                ? "in_stock"
                : "out_of_stock",
            link: origin + "/products/" + p.slug + "?offer=" + o.id,
            image_link:
              origin +
              (p.media.find(
                (m) => m.offer === (o.condition === "used" ? o.id : undefined),
              )?.path || ""),
          };
          return (
            "<item>" +
            Object.entries(fields)
              .map(([k, v]) => "<g:" + k + ">" + escape(v) + "</g:" + k + ">")
              .join("") +
            "</item>"
          );
        }),
      )
      .join("") +
    "</channel></rss>"
  );
}
