import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store, validate } from "../lib/db";
import { basketSchema, checkout, saveCart, transition } from "../lib/trade";
import { xml, report, manage } from "../lib/admin";
import { csvRows } from "../lib/csv";
import { structured, paths } from "../lib/seo";
import {
  bySku,
  blank,
  total,
  search,
  labels,
  matches,
  productSchema,
  priceBounds,
  priceText,
} from "../lib/model";
import { groupSeries, seriesPath, departments } from "../lib/departments";
const s = new Store(":memory:"),
  c = s.catalog(true),
  p = (sku: string) => bySku(c, "RG-" + sku)!,
  settings = c.settings;
const guest = { id: "guest" },
  admin = { id: "staff", role: "admin" };
test("all unique URLs, models, categories, brands and series survive repeat seeding", () => {
  s.seed();
  const v = s.catalog();
  assert.equal(v.categories.length, 9);
  assert.equal(v.products.length, 165);
  assert.equal(v.settings.currency, "EUR");
  assert.equal(new Set(v.products.map((p) => p.brand)).size, 6);
  assert.equal(groupSeries(v.products).length, 55);
  const refs = v.products.flatMap((p) => p.references || []);
  assert.equal(refs.length, 169);
  assert.equal(new Set(refs.map((r) => r.url)).size, 169);
  assert.equal(v.products.flatMap((p) => p.offers).length, 159);
  assert(
    v.products.every(
      (p) =>
        !p.demo &&
        !p.merchantEligible &&
        !p.realCheckout &&
        p.media.length === 1 &&
        p.media[0].sku === p.sku,
    ),
  );
  assert.equal(new Set(v.products.map((p) => p.media[0].source)).size, 165);
  for (const cat of v.categories)
    assert(v.products.some((p) => p.category === cat.slug));
  for (const sku of [
    ...v.settings.featured,
    ...departments.map((d) => d[1]),
    ...v.content.flatMap((c) => c.links),
  ])
    assert(bySku(v, sku), sku);
  assert.throws(() =>
    validate([...v.products, v.products[0]], v.fits, v.categories),
  );
  assert.throws(() =>
    productSchema.parse({ ...v.products[0], realCheckout: true }),
  );
});
test("brand-specific series, model punctuation and filters", () => {
  const model = p("HIKMICRO-LYNX-LH19-3-0");
  assert.equal(search(c.products, "lynx lh19 3.0")[0].sku, model.sku);
  assert.equal(seriesPath(model), "/series/hikmicro-lynx-3-0");
  assert.equal(
    groupSeries(c.products.filter((p) => p.family === "Oryx")).length,
    2,
  );
  assert(
    matches(labels(model, model.offers[0], c), {
      brand: ["HIKMICRO"],
      category: ["Thermal monoculars"],
    }),
  );
  assert(!matches(labels(model, model.offers[0], c), { brand: ["Pulsar"] }));
});
test("conflicting and missing prices remain inquiry-only", () => {
  const no = c.products.filter((p) => !p.offers.length);
  assert.equal(no.length, 6);
  assert.equal(no.filter((p) => priceText(p) === "Price on request").length, 2);
  assert.equal(no.filter((p) => p.references?.length === 2).length, 4);
  assert.deepEqual(priceBounds(p("PULSAR-AXION-XQ19-COMPACT")), [91000, 94900]);
  assert.equal(priceText(p("HIKMICRO-LYNX-LH19-3-0")), "€989.00");
});
test("migration archives retired examples and clears stale baskets without removing custom records", () => {
  const db = new Store(":memory:");
  db.run("DELETE FROM records WHERE kind='meta' AND id='catalog-v2'");
  const sku = "RG-RETIRED";
  db.put("product", sku, {
    ...p("FLIR-M232"),
    sku,
    slug: "retired-unit",
    brand: "Fernmere",
    demo: true,
    offers: [],
  });
  db.put("basket", "user", {
    ...blank(),
    saved: [sku, "RG-FLIR-M232"],
    compare: [sku],
  });
  db.put("content", "custom", {
    slug: "custom",
    title: "Local",
    kind: "policy",
    body: "Shop policy",
    links: [],
  });
  db.seed();
  db.seed();
  assert.equal(db.catalog().products.length, 165);
  assert(db.get("prior-product", sku));
  assert(db.get("content", "custom"));
  assert.deepEqual(db.basket("user").saved, ["RG-FLIR-M232"]);
  assert.deepEqual(db.basket("user").compare, []);
  db.db.close();
});
test("standard, express, single delivery, threshold after discounts and tax rounding", () => {
  assert.deepEqual(total(44800, settings), {
    sub: 44800,
    discount: 0,
    delivery: 0,
    tax: 3584,
    total: 48384,
  });
  assert.equal(total(4500, settings).total, 5855);
  assert.equal(total(25000, settings).delivery, 0);
  assert.equal(
    total(25000, { ...settings, promo: "ONE", discount: 1 }, false, "ONE")
      .delivery,
    995,
  );
  assert.equal(total(44800, settings, true).total, 50879);
  assert.equal(total(18147, settings).tax, 1452);
});
const shipping = {
  fullName: "Demo Tester",
  street: "123 Example",
  city: "Sample",
  state: "NY",
  zip: "10001",
  country: "US",
};
const line = (sku: string, n = 0) => {
  const o = p(sku).offers[n];
  return { id: o.id, price: o.priceCents, qty: 1 };
};
const order = (lines: ReturnType<typeof line>[]) => ({
  lines,
  shipping,
  email: "demo@example.invalid",
  attempt: randomUUID(),
  decline: false,
  total: total(
    lines.reduce((v, l) => v + l.price, 0),
    settings,
  ).total,
});
test("server rejects mismatched fit, private requests, price or quantity tampering", () => {
  assert.throws(() => report(s, guest));
  assert.throws(() => manage(s, guest, {}));
  for (const items of [
    [{ ...line("HIKMICRO-LYNX-LH19-3-0"), price: 1 }],
    [{ ...line("HIKMICRO-LYNX-LH19-3-0"), qty: 9 }],
    [
      line("HIKMICRO-LYNX-LH25-3-0"),
      { ...line("FLIR-M332"), parent: line("HIKMICRO-LYNX-LH25-3-0").id },
    ],
    [{ ...line("FLIR-M364"), qty: 5 }, line("FLIR-M364")],
  ])
    assert.throws(() => saveCart(s, guest.id, { ...blank(), lines: items }));
  assert.throws(() =>
    basketSchema.parse({
      ...blank(),
      lines: [{ ...line("HIKMICRO-LYNX-LH19-3-0"), qty: -1 }],
    }),
  );
});
test("idempotency, rollback, ownership and exactly-once restocking", () => {
  const last = p("FLIR-M364");
  last.offers[0].qty = 1;
  s.put("product", last.sku, last);
  const v = order([line("FLIR-M364")]);
  for (const owner of ["guest", "other"])
    saveCart(s, owner, { ...blank(), lines: v.lines });
  const stock = () => bySku(s.catalog(), "RG-FLIR-M364")!.offers[0].qty;
  assert.throws(() => checkout(s, guest, { ...v, decline: true }));
  assert.equal(stock(), 1);
  const placed = checkout(s, guest, v);
  assert.equal(stock(), 0);
  assert.deepEqual(checkout(s, guest, v), placed);
  assert.throws(() =>
    checkout(s, { id: "other" }, { ...v, attempt: randomUUID() }),
  );
  assert.equal(s.orders("other", placed.id).length, 0);
  assert.throws(() => transition(s, { id: "other" }, placed.id, "Cancelled"));
  transition(s, admin, placed.id, "Fulfilled", "TEST123");
  transition(s, guest, placed.id, "Return requested");
  transition(s, admin, placed.id, "Refunded");
  assert.equal(stock(), 1);
  assert.throws(() => transition(s, admin, placed.id, "Refunded"));
  assert.equal(stock(), 1);
});
test("restart preserves settings, stock, snapshots and cancellations across models", () => {
  const file = join(mkdtempSync(join(tmpdir(), "ridge-")), "test.sqlite"),
    one = new Store(file);
  const v = order([line("HIKMICRO-LYNX-LH19-3-0"), line("FLIR-M232")]);
  saveCart(one, "guest", { ...blank(), lines: v.lines });
  const { id } = checkout(one, guest, v);
  manage(one, admin, {
    op: "settings",
    data: { ...settings, brand: "Test optics" },
  });
  one.db.close();
  const two = new Store(file);
  two.seed();
  assert.equal(two.catalog().settings.brand, "Test optics");
  assert.equal(
    bySku(two.catalog(), "RG-HIKMICRO-LYNX-LH19-3-0")!.offers[0].qty,
    4,
  );
  assert.deepEqual(
    two.orders("guest", id)[0].lines.map((l) => l.warehouse),
    ["Preview only", "Preview only"],
  );
  assert.equal(two.orders("guest", id)[0].terms.brand, "Ridgeglass Optics");
  transition(two, guest, id, "Cancelled");
  assert.equal(
    bySku(two.catalog(), "RG-HIKMICRO-LYNX-LH19-3-0")!.offers[0].qty,
    5,
  );
  assert.throws(() => transition(two, guest, id, "Cancelled"));
  two.db.close();
});
test("feed quarantine and local price edits", () => {
  assert.equal((xml(c, true).match(/<item>/g) || []).length, 159);
  assert(!xml(c).includes("<item>"));
  assert(!paths(c).some((p) => p.startsWith("products/")));
  assert(!structured(p("FLIR-M232"), c)[0].offers);
  assert(csvRows(c, "UNKNOWN,18147,2")[0].error);
  const local = new Store(":memory:");
  manage(local, admin, {
    op: "csv",
    reason: "count",
    data: "RG-FLIR-M232-PREVIEW,45000,3",
  });
  const changed = bySku(local.catalog(), "RG-FLIR-M232")!;
  assert.equal(changed.offers[0].qty, 3);
  assert.equal(priceText(changed), "€450.00");
  assert(!structured(changed, c)[0].offers);
});
