import { z } from "zod";
import { randomBytes } from "node:crypto";
import { type Actor, check, Store, unique } from "./db";
import {
  purchase,
  available,
  fit,
  total,
  offerOf,
  lineSchema,
  name,
  type Basket,
  type Order,
  type Line,
} from "./model";
export const basketSchema = z.object({
  lines: z.array(lineSchema).max(70),
  compare: z.array(name).max(4),
  saved: z.array(name).max(300),
  express: z.boolean(),
  code: z.string().max(20).toUpperCase(),
});
export function price(store: Store, lines: Line[], strict: boolean) {
  const { products, fits } = store.catalog(true);
  const seen = new Map<string, number>();
  return lines.map((line) => {
    const { o, p } = offerOf(products, line.id);
    const count = (seen.get(line.id) || 0) + line.qty;
    seen.set(line.id, count);
    check(
      p && o && available(p, o) && o.qty >= count,
      "Insufficient stock or unavailable offer. Review your cart.",
      409,
    );
    if (strict)
      check(
        o.priceCents === line.price,
        "Price changed. Review the current price.",
        409,
      );
    if (line.parent) {
      const device = offerOf(products, line.parent).p;
      check(
        device &&
          lines.some((l) => l.id === line.parent && !l.parent) &&
          fit(fits, device.sku, p.sku) === "compatible",
        "Fit changed. Separate or remove the accessory before checkout.",
        409,
      );
    }
    return {
      ...line,
      price: o.priceCents,
      name: p.name,
      sku: p.sku,
      condition: o.condition,
      notes: o.notes,
      warranty: o.demoWarrantyMonths,
      warehouse: o.warehouse,
      box: o.boxContents || [...p.boxContents, ...p.includedAccessorySkus],
    };
  });
}
export function saveCart(store: Store, owner: string, b: Basket) {
  unique(b.saved);
  unique(b.compare);
  const s = store.catalog(true).settings;
  check(!b.code || b.code === s.promo, "This code is not active.");
  const lines = price(store, b.lines, true);
  store.put("basket", owner, {
    ...b,
    lines: lines.map((l) => lineSchema.parse(l)),
  });
}
export function basketInfo(store: Store, id: string) {
  const basket = store.basket(id),
    s = store.catalog(true).settings;
  return {
    basket,
    discount: basket.code && s.promo === basket.code ? s.discount : 0,
  };
}
export function checkout(store: Store, user: Actor, data: unknown) {
  const d = purchase.parse(data);
  return store.tx(() => {
    const old = store.rows<{ id: string }>(
      "SELECT id FROM orders WHERE owner=? AND attempt=?",
      user.id,
      d.attempt,
    )[0];
    if (old) return { id: old.id };
    const b = store.basket(user.id),
      { settings: s, content } = store.catalog(true);
    check(
      JSON.stringify(b.lines) === JSON.stringify(d.lines),
      "Your cart changed. Reload to review it.",
      409,
    );
    const lines = price(store, b.lines, true),
      totals = total(
        lines.reduce((n, l) => n + l.price * l.qty, 0),
        s,
        b.express,
        b.code,
      );
    check(
      totals.total === d.total,
      "Totals changed. Please reload before ordering.",
      409,
    );
    check(
      !d.decline,
      "Simulated decline. Choose success and retry. No stock was taken.",
      402,
    );
    const id = "RG" + randomBytes(9).toString("hex").toUpperCase();
    const order: Order = {
      id,
      email: d.email,
      shipping: d.shipping,
      billing: d.billing || d.shipping,
      express: b.express,
      lines,
      status: "Placed",
      created: new Date().toISOString(),
      tracking: "",
      totals,
      terms: { ...s, promo: b.code, discount: totals.discount },
      policies: content.filter((c) => c.kind === "policy"),
    };
    for (const l of lines) store.stock(user.id, l.sku, l.id, -l.qty, id);
    store.run(
      "INSERT INTO orders(id,owner,attempt,snapshot,status) VALUES(?,?,?,?,?)",
      id,
      user.id,
      d.attempt,
      JSON.stringify(order),
      order.status,
    );
    store.put("basket", user.id, { ...b, lines: [], code: "" });
    store.log(user.id, "Order placed", id);
    return { id };
  });
}
export function transition(
  store: Store,
  user: Actor,
  id: string,
  status: string,
  tracking = "",
) {
  return store.tx(() => {
    const admin = user.role === "admin",
      o = store.orders(admin ? undefined : user.id, id)[0];
    check(o, "Order not found.", 404);
    const refund =
      status === "Refunded" &&
      admin &&
      ["Return requested", "Fulfilled", "Placed"].includes(o.status);
    check(
      refund ||
        (status === "Cancelled" && o.status === "Placed") ||
        (status === "Return requested" &&
          o.status === "Fulfilled" &&
          Date.now() - Date.parse(o.created) <=
            86400000 * o.terms.standardReturnDays) ||
        (admin &&
          status === "Fulfilled" &&
          o.status === "Placed" &&
          tracking.trim()),
      "This action is unavailable. Check the order status or tracking reference.",
      409,
    );
    if (refund || status === "Cancelled")
      for (const l of o.lines)
        store.stock(user.id, l.sku, l.id, l.qty, status + " " + id);
    store.run(
      "UPDATE orders SET status=?,tracking=? WHERE id=?",
      status,
      tracking || o.tracking,
      id,
    );
    store.log(user.id, status, id);
  });
}
