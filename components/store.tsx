"use client";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Heart,
  Check,
  Scale,
  X,
  ShoppingBag,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import {
  type Catalog,
  type Basket,
  type Product,
  type Offer,
  type Line,
  available,
  href,
  photo,
  spec,
  priceText,
  compareUrl,
} from "@/lib/model";
import type { Actor } from "@/lib/db";
export type Result = {
  ok: boolean;
  error?: string;
  id?: string;
  basket?: Basket;
  discount?: number;
};
type Context = {
  c: Catalog;
  user?: Omit<Actor, "id">;
  b: Basket;
  discount: number;
  busy: boolean;
  request: (action: string, data?: unknown) => Promise<Result>;
  save: (patch: Partial<Basket>, open?: boolean) => Promise<Result>;
  add: (lines: Line[]) => void;
  drawer: (v: boolean) => void;
};
const Store = createContext<Context>(null!);
export const useStore = () => useContext(Store);
export function Shop({
  children,
  c,
  user,
  basket,
  discount: amount,
  mini,
}: {
  children: ReactNode;
  c: Catalog;
  user?: Context["user"];
  basket: Basket;
  discount: number;
  mini: ReactNode;
}) {
  const [b, set] = useState(basket),
    [discount, disc] = useState(amount),
    [open, drawer] = useState(false),
    [error, err] = useState(""),
    [busy, pending] = useState(false);
  const router = useRouter(),
    path = usePathname();
  const lock = useRef(false);
  async function request(action: string, data?: unknown): Promise<Result> {
    if (lock.current) return { ok: false };
    lock.current = true;
    pending(true);
    err("");
    try {
      const r = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, data }),
      });
      const result: Result = await r.json();
      if (!result.ok) {
        err(result.error || "Please retry.");
        return result;
      }
      if (result.basket) {
        set(result.basket);
        disc(result.discount || 0);
      }
      if (
        ["admin", "order", "logout", "login", "register", "lookup"].includes(
          action,
        )
      )
        router.refresh();
      return result;
    } catch {
      err("Connection lost. Please try again.");
      return { ok: false };
    } finally {
      lock.current = false;
      pending(false);
    }
  }
  async function save(patch: Partial<Basket>, show = false) {
    const res = await request("cart", { ...b, ...patch });
    if (res.ok && show) drawer(true);
    return res;
  }
  function add(items: Line[]) {
    const lines = b.lines.map((l) => ({ ...l }));
    for (const item of items) {
      const found = lines.find(
        (l) =>
          l.id === item.id &&
          item.parent === l.parent &&
          item.width === l.width,
      );
      if (found) found.qty += item.qty;
      else lines.push(item);
    }
    void save({ lines }, true);
  }
  const close = () => drawer(false);
  return (
    <Store.Provider
      value={{ c, b, user, discount, request, busy, save, add, drawer }}
    >
      {children}
      {open && (
        <Modal title="Your cart" close={close}>
          {mini}
          {error && (
            <p className="warn" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
      {error && !open && (
        <button
          type="button"
          className="toast"
          onClick={() => err("")}
          role="alert"
        >
          {error}
          <X size={18} />
        </button>
      )}
      {b.compare.length > 0 &&
        !["/compare", "/checkout", "/admin", "/cart"].includes(path) && (
          <div className="tray">
            <a href={compareUrl(b.compare)}>
              Compare ({b.compare.length}) <ArrowRight size={16} />
            </a>
            <button
              aria-label="Clear comparison"
              onClick={() => save({ compare: [] })}
            >
              <X size={16} />
            </button>
          </div>
        )}
    </Store.Provider>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!,
      previous = document.activeElement;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="between dialogTitle">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Choose({
  p,
  o,
  heart = false,
}: {
  p: Product;
  o?: Offer;
  heart?: boolean;
}) {
  const { b, save, busy } = useStore(),
    k = heart ? "saved" : "compare",
    list = b[k],
    choice = o?.condition === "used" ? o.id : p.sku,
    on = list.includes(choice);
  return (
    <button
      aria-pressed={on}
      disabled={busy || (!on && !heart && list.length >= 4)}
      className={heart ? "heart icon" : "compareBtn"}
      onClick={() =>
        save({
          [k]: on
            ? list.filter((s) => s !== choice)
            : [
                ...list.filter(
                  (v) =>
                    !p.offers.some((offer) => offer.id === v) && v !== p.sku,
                ),
                choice,
              ],
        })
      }
      aria-label={
        (on ? "Remove " : "") + (heart ? "Save " : "Compare ") + p.model
      }
    >
      {heart ? (
        <Heart size={19} fill={on ? "currentColor" : "none"} />
      ) : (
        <>
          {on ? <Check size={16} /> : <Scale size={16} />}
          {on ? "Added" : "Compare"}
        </>
      )}
    </button>
  );
}
export function ProductImage({ p, o }: { p: Product; o?: Offer }) {
  const m = photo(p, o);
  return m ? (
    <img loading="lazy" src={m.path} width="420" height="420" alt={m.alt} />
  ) : null;
}
export function Card({ p, o = p.offers[0] }: { p: Product; o?: Offer }) {
  const { add, busy } = useStore(),
    sold = !available(p, o),
    link = href(p, o?.condition === "used" ? o : undefined);
  const keys = Object.keys(p.attributes)
    .filter(
      (k) =>
        p.attributes[k] != null &&
        !["activeIr", "acceptsSku", "series", "deviceType"].includes(k),
    )
    .slice(0, 3);
  return (
    <article className="card">
      <div className="pic">
        <a href={link}>
          <ProductImage p={p} o={o} />
        </a>
        <Choose p={p} o={o} heart />
      </div>
      <div className="cardinfo">
        <div className="kicker">
          {p.brand} · {p.family}
        </div>
        <h3>
          <a href={link}>{p.name.slice(p.brand.length + 1)}</a>
        </h3>
        <small>{keys.map((k) => spec(k, p.attributes[k])).join(" · ")}</small>
        <div className="cardprice">{priceText(p, o)}</div>
        <div className="stock">
          {o
            ? "Reference price"
            : p.references?.length === 2
              ? "Two listed prices"
              : "Inquiry only"}
        </div>
      </div>
      <div className="between cardfoot">
        <Choose p={p} o={o} />
        {sold && (
          <a href={link}>
            View model <ChevronRight size={15} />
          </a>
        )}
        {!sold &&
          (p.offers.length > 1 ? (
            <a href={link}>
              Choose model <ChevronRight size={15} />
            </a>
          ) : (
            <button
              disabled={busy}
              aria-label={"Add " + p.model + " to cart"}
              onClick={() => add([{ id: o.id, qty: 1, price: o.priceCents }])}
            >
              <ShoppingBag size={16} /> Add
            </button>
          ))}
      </div>
    </article>
  );
}
export function Grid({ products }: { products: Product[] }) {
  return (
    <div className="grid">
      {products.map((p) => (
        <Card key={p.sku} p={p} />
      ))}
    </div>
  );
}
export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{body}</p>
      <a className="btn" href="/shop">
        Browse all products <ArrowRight size={17} />
      </a>
    </div>
  );
}
export function Ask({ model = "" }: { model?: string }) {
  const { request, busy, user } = useStore(),
    [sent, set] = useState(false);
  return sent ? (
    <p role="status">Saved in the local demo inbox. No email was sent.</p>
  ) : (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await request(
          "ask",
          Object.fromEntries(new FormData(e.currentTarget)),
        );
        set(res.ok);
      }}
    >
      <label>
        Model and condition
        <input name="model" defaultValue={model} />
      </label>
      <label>
        Email
        <input type="email" required name="email" defaultValue={user?.email} />
      </label>
      <label>
        Your question
        <textarea name="message" required minLength={5} maxLength={2000} />
      </label>
      <small>
        Use fictional details. This message stays in the private demo.
      </small>
      <button disabled={busy} className="btn">
        Save inquiry
      </button>
    </form>
  );
}
