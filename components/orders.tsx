"use client";
import { useState, useRef } from "react";
import { Minus, Plus, Trash2, ArrowRight, CheckCircle2 } from "lucide-react";
import {
  type Order,
  offerOf,
  available,
  dollars,
  money,
  total,
  states,
  href,
  fit,
} from "@/lib/model";
import { useStore, ProductImage, Empty } from "./store";
import { terms } from "@/lib/copy";
function useTotals() {
  const { b, c, discount } = useStore();
  return total(
    b.lines.reduce(
      (n, l) =>
        n + l.qty * (offerOf(c.products, l.id).o?.priceCents ?? l.price),
      0,
    ),
    { ...c.settings, promo: b.code, discount },
    b.express,
    b.code,
  );
}
function Breakdown({
  t,
  currency = "EUR",
}: {
  t: Order["totals"];
  currency?: string;
}) {
  const amount = (n: number) => money(n, currency);
  return (
    <div className="amounts">
      <div>
        Merchandise<span>{amount(t.sub)}</span>
      </div>
      <div>
        Discount<span>{amount(t.discount)}</span>
      </div>
      <div>
        Delivery<span>{t.delivery ? amount(t.delivery) : "Free"}</span>
      </div>
      <div>
        Demo tax<span>{amount(t.tax)}</span>
      </div>
      <div>
        Total <strong>{amount(t.total)}</strong>
      </div>
    </div>
  );
}
function DeliveryOptions() {
  const { b, save, c, busy } = useStore(),
    s = c.settings;
  return (
    <fieldset>
      <legend>Delivery</legend>
      {[false, true].map((v, i) => (
        <label key={i}>
          <input
            type="radio"
            name="delivery"
            disabled={busy}
            checked={b.express === v}
            onChange={() => save({ express: v })}
          />
          {v
            ? "Express · 1–2 days · " + dollars(s.expressCents)
            : "Standard · 3–5 days"}
        </label>
      ))}
      <small>
        Estimated business days. Free standard from{" "}
        {dollars(s.standardFreeFromCents)} after discounts, otherwise{" "}
        {dollars(s.standardCents)}.
      </small>
    </fieldset>
  );
}
export function Cart({
  mini = false,
  review = false,
}: {
  mini?: boolean;
  review?: boolean;
}) {
  const { c, b, save, busy } = useStore(),
    [code, C] = useState(b.code),
    t = useTotals();
  if (!b.lines.length)
    return (
      <Empty
        title="Your cart is empty"
        body="Find an observation device or a spare that fits."
      />
    );
  const issue = b.lines.some((l) => {
    const { p, o } = offerOf(c.products, l.id);
    const parent = offerOf(c.products, l.parent || "").p;
    return (
      !p ||
      !o ||
      !available(p, o) ||
      o.priceCents !== l.price ||
      o.qty <
        b.lines.filter((v) => v.id === l.id).reduce((n, v) => n + v.qty, 0) ||
      (!!l.parent &&
        (!parent || fit(c.fits, parent.sku, p.sku) !== "compatible"))
    );
  });
  const items = b.lines.map((line, i) => {
    const { p, o } = offerOf(c.products, line.id),
      parent = offerOf(c.products, line.parent || "").p;
    const invalid =
      !p ||
      !o ||
      !available(p, o) ||
      o.qty <
        b.lines.filter((l) => l.id === line.id).reduce((n, l) => n + l.qty, 0);
    const mismatch =
      !!line.parent &&
      (!parent || !p || fit(c.fits, parent.sku, p.sku) !== "compatible");

    function change(qty: number) {
      const lines = b.lines
        .filter((_, j) => j !== i || qty > 0)
        .map((l) =>
          l === line
            ? { ...l, qty }
            : !qty && l.parent === line.id
              ? { ...l, parent: undefined }
              : l,
        );
      void save({ lines });
    }
    return (
      <div className="cartline" key={i}>
        {p && (
          <a href={href(p, o)}>
            <ProductImage p={p} o={o} />
          </a>
        )}
        <div>
          <b>{p?.name || line.id}</b>
          <small>
            {o?.condition} · {line.id} · {dollars(o?.priceCents ?? line.price)}{" "}
            each
          </small>
          {line.parent && (
            <small>
              Extra for {parent?.model}{" "}
              {line.width && " · " + line.width + " mm"}
            </small>
          )}
          {parent && (
            <button
              type="button"
              className="link"
              onClick={() =>
                save({
                  lines: b.lines.map((l) =>
                    l === line ? { ...l, parent: undefined } : l,
                  ),
                })
              }
            >
              Keep separately
            </button>
          )}
          {invalid ? (
            <p className="warn">No longer available in this quantity.</p>
          ) : mismatch ? (
            <p className="warn">Fit has changed. Separate or remove.</p>
          ) : line.price !== o?.priceCents ? (
            <button
              type="button"
              className="link"
              onClick={() =>
                save({
                  lines: b.lines.map((l) => ({
                    ...l,
                    price: offerOf(c.products, l.id).o?.priceCents || l.price,
                  })),
                })
              }
            >
              Accept new prices
            </button>
          ) : null}
          {review ? (
            <small>Qty {line.qty}</small>
          ) : (
            <div className="qty">
              <button
                disabled={busy || line.qty === 1}
                aria-label="Decrease"
                onClick={() => change(line.qty - 1)}
              >
                <Minus size={15} />
              </button>
              {line.qty}
              <button
                disabled={busy || line.qty >= (o?.qty || 0)}
                aria-label="Increase"
                onClick={() => change(line.qty + 1)}
              >
                <Plus size={15} />
              </button>
              <button
                disabled={busy}
                aria-label={"Remove " + line.id}
                onClick={() => change(0)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
        <strong>{dollars(line.qty * (o?.priceCents ?? line.price))}</strong>
      </div>
    );
  });
  return (
    <div className={mini || review ? "" : "two"}>
      <div>
        {items}
        {!review && (
          <>
            <small>Removing a device keeps its extras as separate items.</small>
            <a className="link footlinks" href="/shop">
              Continue browsing <ArrowRight size={16} />
            </a>
          </>
        )}
      </div>
      <div className={mini || review ? "summarybox plain" : "summarybox"}>
        {!review && (
          <>
            <DeliveryOptions />
            <div className="row code">
              <input
                value={code}
                aria-label="Discount code"
                placeholder="Discount code"
                onChange={(e) => C(e.target.value)}
              />
              <button
                className="linebtn"
                disabled={busy}
                onClick={() => {
                  if (b.code) C("");
                  save({ code: b.code ? "" : code.trim().toUpperCase() });
                }}
              >
                {b.code ? "Remove" : "Apply"}
              </button>
            </div>
          </>
        )}
        <Breakdown t={t} />
        {!review && !issue && !busy && (
          <a className="btn full" href="/checkout">
            Guest checkout <ArrowRight size={17} />
          </a>
        )}
        {(mini || review) && (
          <a className="link footlinks" href="/cart">
            Edit full cart
          </a>
        )}
      </div>
    </div>
  );
}
function Address({ pre = "" }: { pre?: string }) {
  return (
    <div className="fields">
      {[
        ["fullName", "Full name", "name"],
        ["street", "Street address", "address-line1"],
        ["unit", "Unit (optional)", "address-line2"],
        ["city", "City", "address-level2"],
        ["state", "State", "address-level1"],
        ["zip", "ZIP code", "postal-code"],
        ["country", "Country", "country"],
      ].map(([key, label, auto]) => (
        <label key={key}>
          {label}
          {key === "state" || key === "country" ? (
            <select
              required
              name={pre + key}
              autoComplete={(pre ? "billing " : "shipping ") + auto}
            >
              {key === "state" ? (
                <>
                  <option value="">Select state</option>
                  {states.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </>
              ) : (
                <option value="US">United States</option>
              )}
            </select>
          ) : (
            <input
              name={pre + key}
              minLength={key === "unit" ? 0 : key === "street" ? 3 : 2}
              maxLength={100}
              required={key !== "unit"}
              autoComplete={(pre ? "billing " : "shipping ") + auto}
              pattern={
                key === "zip" ? "(?!000)[0-9]{5}(-[0-9]{4})?" : undefined
              }
            />
          )}
        </label>
      ))}
    </div>
  );
}
export function Checkout() {
  const { b, c, busy, user, request } = useStore(),
    t = useTotals();
  const [different, D] = useState(false),
    [decline, S] = useState(false),
    attempt = useRef(""),
    [failure, F] = useState("");
  if (!b.lines.length) return <Empty title="No items to check out" />;
  return (
    <form
      className="two checkout"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        function addr(pre = "") {
          return Object.fromEntries(
            [
              "fullName",
              "street",
              "unit",
              "city",
              "state",
              "zip",
              "country",
            ].map((k) => [k, data[pre + k]]),
          );
        }
        if (!attempt.current) attempt.current = crypto.randomUUID();
        const r = await request("checkout", {
          shipping: addr(),
          billing: different ? addr("bill") : undefined,
          email: data.email,
          attempt: attempt.current,
          decline,
          total: t.total,
          lines: b.lines,
        });
        if (r.ok) location.replace("/confirmation");
        else F(r.error || "Please retry.");
      }}
    >
      <div className="form">
        <p className="notice">
          Private demo · Use fictional US details. Other destinations are
          unsupported. No real payment or shipment.
        </p>
        <label>
          Email
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            defaultValue={user?.email}
          />
        </label>
        <h2>Shipping address</h2>
        <Address />
        <label>
          <input
            type="checkbox"
            checked={different}
            onChange={() => D(!different)}
          />
          Use a separate billing address
        </label>
        {different && <Address pre="bill" />}
        <DeliveryOptions />
        <fieldset>
          <legend>Simulated payment</legend>
          <label>
            <input
              type="radio"
              name="outcome"
              checked={!decline}
              onChange={() => S(false)}
            />
            Success
          </label>
          <label>
            <input
              type="radio"
              name="outcome"
              checked={decline}
              onChange={() => S(true)}
            />
            Decline
          </label>
        </fieldset>
        <small>{terms(c.settings)}</small>
      </div>
      <div className="summarybox">
        <h2>Order summary</h2>
        <Cart review />
        {failure && (
          <div className="warn" role="alert">
            {failure}
            {decline && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  S(false);
                  F("");
                }}
              >
                Retry with success
              </button>
            )}
          </div>
        )}
        <button className="btn full" disabled={busy}>
          Place demo order
        </button>
      </div>
    </form>
  );
}
export function Login({
  admin = false,
  after = false,
}: {
  admin?: boolean;
  after?: boolean;
}) {
  const { request, busy, user } = useStore(),
    [create, C] = useState(after);
  if (user?.email)
    return (
      <div className="row">
        <span>{user.email}</span>
        {user.role === "admin" && (
          <a className="link" href="/admin">
            Admin dashboard
          </a>
        )}
        <button
          className="linebtn"
          onClick={async () => {
            if ((await request("logout")).ok) location.reload();
          }}
        >
          Sign out
        </button>
      </div>
    );
  return (
    <form
      className="form narrow"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          (
            await request(
              create ? "register" : "login",
              Object.fromEntries(new FormData(e.currentTarget)),
            )
          ).ok
        )
          location.assign(admin ? "/admin" : "/account");
      }}
    >
      <h2>
        {create
          ? "Create an account"
          : admin
            ? "Administrator sign in"
            : "Sign in"}
      </h2>
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={create ? "new-password" : "current-password"}
          required
          minLength={10}
          maxLength={72}
          placeholder="At least 10 characters"
        />
      </label>
      <button className="btn" disabled={busy}>
        {create ? "Create account" : "Sign in"}
      </button>
      {!admin && (
        <button type="button" className="link" onClick={() => C(!create)}>
          {create ? "Already registered? Sign in" : "Create a demo account"}
        </button>
      )}
    </form>
  );
}
export function OrderView({ o, admin = false }: { o: Order; admin?: boolean }) {
  const { request, busy } = useStore(),
    [tracking, T] = useState("");
  const change = (status: string) =>
    request("order", {
      id: o.id,
      status,
      tracking: status === "Fulfilled" ? tracking : "",
    });
  return (
    <div className="order">
      <div className="between">
        <strong>{o.id}</strong>
        <b>{o.status}</b>
      </div>
      <small>
        {o.created.slice(0, 10)} · {o.express ? "Express" : "Standard"} ·{" "}
        {o.tracking}
      </small>
      {o.lines.map((l, i) => (
        <p key={i}>
          {l.qty} × {l.name} · {l.condition} ·{" "}
          {l.warranty ? l.warranty + " months" : "Warranty unconfirmed"} —{" "}
          {money(l.qty * l.price, o.terms.currency || "USD")}
        </p>
      ))}
      <Breakdown t={o.totals} currency={o.terms.currency || "USD"} />
      <details>
        <summary>Delivery and terms at purchase</summary>
        <p>{Object.values(o.shipping).filter(Boolean).join(", ")}</p>
        <p>{terms(o.terms)}</p>
        {o.policies
          .filter((v) => ["warranty", "returns"].includes(v.slug))
          .map((v) => (
            <p key={v.slug}>{v.body}</p>
          ))}
      </details>
      <div className="row">
        {o.status === "Placed" && (
          <button
            className="linebtn"
            disabled={busy}
            onClick={() => {
              if (confirm("Cancel this demo order and restock every item?"))
                change("Cancelled");
            }}
          >
            Cancel order
          </button>
        )}
        {o.status === "Fulfilled" && (
          <button
            className="linebtn"
            disabled={busy}
            onClick={() => change("Return requested")}
          >
            Request return
          </button>
        )}
        {admin && o.status === "Placed" && (
          <>
            <input
              placeholder="Demo tracking reference"
              aria-label="Tracking reference"
              value={tracking}
              onChange={(e) => T(e.target.value)}
            />
            <button
              disabled={!tracking || busy}
              className="btn"
              onClick={() => change("Fulfilled")}
            >
              Fulfill
            </button>
          </>
        )}
        {admin &&
          ["Placed", "Fulfilled", "Return requested"].includes(o.status) && (
            <button
              className="linebtn"
              disabled={busy}
              onClick={() => {
                if (confirm("Issue full simulated refund and restock?"))
                  change("Refunded");
              }}
            >
              Refund & restock
            </button>
          )}
      </div>
    </div>
  );
}
export function Orders({ orders, page }: { orders: Order[]; page: string }) {
  const { user, request, busy } = useStore(),
    [id, set] = useState("");
  return (
    <div className="article">
      {page === "confirmation" && orders.length > 0 && (
        <div className="notice">
          <CheckCircle2 /> Your demo order is recorded. Save your order number
          for lookup. No payment was taken.
        </div>
      )}
      {page === "account" && <Login />}
      {page === "track" && (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await request(
              "lookup",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
            set(r.id || "");
          }}
        >
          <label>
            Order number
            <input name="id" required />
          </label>
          <label>
            Order email
            <input type="email" name="email" required />
          </label>
          <button className="btn" disabled={busy}>
            Find order
          </button>
        </form>
      )}
      {orders
        .filter(
          (o, i) =>
            page === "account" ||
            (page === "confirmation" ? i === 0 : o.id === id),
        )
        .map((o) => (
          <OrderView o={o} key={o.id} />
        ))}
      {page === "confirmation" && !user?.email && <Login after />}
      {page !== "track" && (
        <a href="/track" className="link footlinks">
          Look up another order <ArrowRight size={16} />
        </a>
      )}
    </div>
  );
}
