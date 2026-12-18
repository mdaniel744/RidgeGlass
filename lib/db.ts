import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { content } from "./copy";
import {
  productSchema,
  fitSchema,
  categorySchema,
  settingsSchema,
  mediaSchema,
  blank,
  type Catalog,
  type Product,
  type Fit,
  type Basket,
  type Order,
  type Content,
} from "./model";
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function check(ok: unknown, message: string, status = 400): asserts ok {
  if (!ok) throw new Problem(message, status);
}
export function unique(keys: string[]) {
  check(
    new Set(keys).size === keys.length,
    "Duplicate identifiers. Check SKUs, slugs, model codes and offer IDs.",
  );
}
export function validate(
  ps: Product[],
  fits: Fit[],
  cats: Catalog["categories"],
) {
  for (const k of ["sku", "slug", "mpn"] as const)
    unique(ps.map((p) => p[k].toLowerCase()).filter(Boolean));
  unique(ps.flatMap((p) => p.offers.map((o) => o.id)));
  unique(cats.map((c) => c.slug));
  unique(fits.map((f) => f.deviceSku + "/" + f.accessorySku));
  const has = (k: string, kind: string) =>
    ps.some((p) => p.sku === k && p.kind === kind);
  for (const f of fits)
    check(
      has(f.deviceSku, "device") && has(f.accessorySku, "accessory"),
      "Broken compatibility reference",
    );
  for (const p of ps) {
    check(
      cats.some((c) => c.slug === p.category && c.kind === p.kind),
      "Category type mismatch",
    );
    for (const a of p.includedAccessorySkus)
      check(
        fits.some(
          (f) =>
            f.deviceSku === p.sku &&
            f.accessorySku === a &&
            f.status === "compatible",
        ),
        "Included part needs an explicit match",
      );
    if (p.attributes.acceptsSku)
      check(
        has(String(p.attributes.acceptsSku), "accessory"),
        "Unknown charging target",
      );
    if (p.status === "published") {
      check(
        p.media.some((m) => !m.offer) &&
          p.media.every(
            (m) =>
              m.sku === p.sku &&
              ((m.path.startsWith("/" + p.sku + "-") &&
                existsSync(path.join(process.cwd(), "public", m.path))) ||
                (p.references?.length &&
                  m.path === "/catalog-media/" + p.sku)) &&
              (!m.offer || p.offers.some((o) => o.id === m.offer)),
          ),
        "Check media files and SKU before publication",
      );
      for (const o of p.offers)
        if (o.condition === "used")
          check(
            p.media.some((m) => m.offer === o.id),
            "Used unit needs separate images",
          );
    }
  }
}
export type Actor = { id: string; email?: string; role?: string };
export type Inquiry = {
  id: string;
  email: string;
  message: string;
  model: string;
  status: string;
  created: string;
};
export class Store {
  db: DatabaseSync;
  constructor(file: string) {
    mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(
      readFileSync(path.join(process.cwd(), "migrations/001.sql"), "utf8"),
    );
    if (!this.get("meta", "ready") || !this.get("meta", "catalog-v2"))
      this.seed();
  }
  run(sql: string, ...values: (string | number)[]) {
    return this.db.prepare(sql).run(...values);
  }
  rows<T>(sql: string, ...values: (string | number)[]) {
    return this.db
      .prepare(sql)
      .all(...values)
      .map((row) => ({ ...row })) as T[];
  }
  tx<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  get<T>(kind: string, id: string): T | undefined {
    const row = this.rows<{ data: string }>(
      "SELECT data FROM records WHERE kind=? AND id=?",
      kind,
      id,
    )[0];
    return row && JSON.parse(row.data);
  }
  all<T>(kind: string): T[] {
    return this.rows<{ data: string }>(
      "SELECT data FROM records WHERE kind=? ORDER BY rowid",
      kind,
    ).map((r) => JSON.parse(r.data));
  }
  put(kind: string, id: string, data: unknown, initial = false) {
    this.run(
      "INSERT INTO records VALUES(?,?,?) ON CONFLICT(kind,id) DO " +
        (initial ? "NOTHING" : "UPDATE SET data=excluded.data"),
      kind,
      id,
      JSON.stringify(data),
    );
  }
  log(actor: string, action: string, subject: string, reason = "") {
    this.run(
      "INSERT INTO events(actor,action,subject,reason) VALUES(?,?,?,?)",
      actor,
      action,
      subject,
      reason,
    );
  }
  seed() {
    const read = (file: string) =>
      JSON.parse(
        readFileSync(path.join(process.cwd(), "data", file + ".json"), "utf8"),
      );
    const input = z
      .object({
        schemaVersion: z.literal(2),
        products: z.array(productSchema),
        settings: settingsSchema,
        compatibility: z.array(fitSchema),
        categories: z.array(categorySchema),
      })
      .parse(read("catalog"));
    const media = z.array(mediaSchema).parse(read("media"));
    // A source checkout can use the same image route as the portable preview.
    for (const m of media) {
      if (
        m.path.startsWith("/" + m.sku + "-") &&
        !existsSync(path.join(process.cwd(), "public", m.path))
      ) {
        m.path = "/catalog-media/" + m.sku;
      }
    }
    for (const p of input.products) {
      p.media = media.filter((m) => m.sku === p.sku);
      // Keep the source model codes and series aliases from the import.
    }
    validate(input.products, input.compatibility, input.categories);
    this.tx(() => {
      if (!this.get("meta", "catalog-v2") && this.get("meta", "ready")) {
        const old = this.all<Product>("product").filter(
          (p) =>
            p.demo &&
            ["Cairnwell", "Fernmere", "Orison Field"].includes(p.brand),
        );
        const removed = new Set(
          old.flatMap((p) => [p.sku, ...p.offers.map((o) => o.id)]),
        );
        const keepCategories = new Set(
          this.all<Product>("product")
            .filter((p) => !removed.has(p.sku))
            .map((p) => p.category),
        );
        const archive = (kind: string, id: string) => {
          const value = this.get(kind, id);
          if (value !== undefined) {
            this.put("prior-" + kind, id, value, true);
            this.run("DELETE FROM records WHERE kind=? AND id=?", kind, id);
          }
        };
        for (const p of old) archive("product", p.sku);
        for (const f of this.all<Fit>("fit"))
          if (removed.has(f.deviceSku) || removed.has(f.accessorySku))
            archive("fit", f.deviceSku + "/" + f.accessorySku);
        for (const cat of this.all<Catalog["categories"][number]>("category")) {
          if (
            !keepCategories.has(cat.slug) ||
            input.categories.some((c) => c.slug === cat.slug)
          )
            archive("category", cat.slug);
        }
        for (const q of this.all<Content>("content"))
          if (content.some((v) => v.slug === q.slug))
            archive("content", q.slug);
        const settings = this.get<Catalog["settings"]>("settings", "current");
        if (settings) {
          this.put("prior-settings", "current", settings, true);
          this.put("settings", "current", {
            ...settings,
            currency: "EUR",
            featured: input.settings.featured,
          });
        }
        for (const { id } of this.rows<{ id: string }>(
          "SELECT id FROM records WHERE kind='basket'",
        )) {
          const old = this.basket(id);
          this.put("prior-basket", id, old, true);
          this.put("basket", id, {
            ...old,
            lines: old.lines.filter((l) => !removed.has(l.id)),
            saved: old.saved.filter((v) => !removed.has(v)),
            compare: old.compare.filter((v) => !removed.has(v)),
          });
        }
        this.log(
          "system",
          "Catalog upgrade",
          "Jagdsaison24",
          "Archived the original example inventory and preserved order history.",
        );
      }
      for (const p of input.products) this.put("product", p.sku, p, true);
      for (const f of input.compatibility)
        this.put("fit", f.deviceSku + "/" + f.accessorySku, f, true);
      for (const c of input.categories) this.put("category", c.slug, c, true);
      for (const c of content) this.put("content", c.slug, c, true);
      this.put("settings", "current", input.settings, true);
      this.put("meta", "secret", randomBytes(48).toString("hex"), true);
      const result = this.catalog(true);
      validate(result.products, result.fits, result.categories);
      this.put("meta", "catalog-v2", true);
      this.put("meta", "ready", true);
    });
  }
  catalog(admin = false): Catalog {
    const products = this.all<Product>("product").filter(
      (p) => admin || p.status === "published",
    );
    const settings = this.get<Catalog["settings"]>("settings", "current")!;
    const fits = this.all<Fit>("fit").filter(
      (f) =>
        admin ||
        [f.deviceSku, f.accessorySku].every((s) =>
          products.some((p) => p.sku === s),
        ),
    );
    if (!admin) {
      settings.promo = "";
      settings.discount = 0;
      for (const p of products) {
        p.evidence = "";
        p.verified = "";
        p.documents = [];
      }
      for (const f of fits) f.basis = "Demo";
    }
    return {
      products,
      fits,
      categories: this.all("category"),
      settings,
      content: this.all<Content>("content"),
    };
  }
  basket(owner: string) {
    return this.get<Basket>("basket", owner) || blank();
  }
  orders(owner?: string, id?: string): Order[] {
    return this.rows<{ snapshot: string; status: string; tracking: string }>(
      "SELECT snapshot,status,tracking FROM orders WHERE 1=1" +
        (owner
          ? " AND (owner=? OR id IN (SELECT id FROM grants WHERE owner=?))"
          : "") +
        (id ? " AND id=?" : "") +
        " ORDER BY rowid DESC",
      ...[...(owner ? [owner, owner] : []), ...(id ? [id] : [])],
    ).map((r) => ({
      ...JSON.parse(r.snapshot),
      status: r.status,
      tracking: r.tracking,
    }));
  }
  stock(
    actor: string,
    sku: string,
    id: string,
    change: number,
    reason: string,
  ) {
    const retired = !this.get<Product>("product", sku),
      p = this.get<Product>(retired ? "prior-product" : "product", sku)!,
      o = p.offers.find((o) => o.id === id);
    check(
      o &&
        o.qty + change >= 0 &&
        o.qty + change <= (o.condition === "used" ? 1 : 100000),
      "Stock changed. Please review your cart.",
      409,
    );
    o.qty += change;
    p.version++;
    this.put(retired ? "prior-product" : "product", sku, p);
    this.log(actor, "Stock " + (change > 0 ? "+" : "") + change, id, reason);
  }
  session(owner: string) {
    const id = randomUUID();
    this.run(
      "INSERT INTO sessions VALUES(?,?,?)",
      id,
      owner,
      Date.now() + 2592000000,
    );
    return id;
  }
  actor(id: string): Actor | undefined {
    return this.rows<Actor>(
      "SELECT sessions.owner AS id, email, role FROM sessions LEFT JOIN customers ON customers.id=sessions.owner WHERE sessions.id=? AND expires>?",
      id,
      Date.now(),
    )[0];
  }
  limit(bucket: string, max: number) {
    const now = Date.now();
    this.run("DELETE FROM limits WHERE expires<?", now);
    this.run(
      "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1",
      bucket,
      now + 60000,
    );
    check(
      this.rows<{ n: number }>("SELECT n FROM limits WHERE bucket=?", bucket)[0]
        .n <= max,
      "Please wait a minute and try again.",
      429,
    );
  }
}
let shared: Store | undefined;
export const db = () =>
  (shared ??= new Store(process.env.RIDGE_DB || ".runtime/local.sqlite"));
