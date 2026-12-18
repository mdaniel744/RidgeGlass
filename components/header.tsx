"use client";
import { useState } from "react";
import {
  Search,
  Truck,
  UserRound,
  ShoppingCart,
  Heart,
  ChartNoAxesColumn,
  Menu,
  ArrowRight,
  X,
} from "lucide-react";
import {
  type Product,
  href,
  bySku,
  photo,
  compareUrl,
  search,
} from "@/lib/model";
import { Modal, useStore } from "./store";
import { groupSeries, seriesPath } from "@/lib/departments";
import { MainNavigation, MobileNavigation } from "./navigation";
export function Logo() {
  const { c } = useStore();
  return (
    <a href="/" className="logo" aria-label={c.settings.brand}>
      <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path
            key={a}
            transform={"rotate(" + a + " 24 24)"}
            d="M 24 1 A 23 23 0 0 1 42.5 10.3 L 23.8 10.3 L 15.4 24.7 Z"
            fill="currentColor"
          />
        ))}
      </svg>
      <span>
        {c.settings.brand.replace(/ optics$/i, "")}
        <b>OPTICS</b>
      </span>
    </a>
  );
}
function SearchBar() {
  const { c } = useStore(),
    [q, set] = useState(""),
    [open, show] = useState(false),
    [index, pick] = useState(-1);
  const matches = search(c.products, q);
  const products = matches.filter((p) => p.kind === "device").slice(0, 4);
  const spares = matches.filter((p) => p.kind === "accessory").slice(0, 3);
  if (products.length && !spares.length)
    for (const f of c.fits
      .filter(
        (f) => f.deviceSku === products[0].sku && f.status === "compatible",
      )
      .slice(0, 3)) {
      const p = bySku(c, f.accessorySku);
      if (p) spares.push(p);
    }
  const hit = (p: Product) => ({
    text: p.brand + " " + p.model + (p.mpn ? " · " + p.mpn : ""),
    url: href(
      p,
      p.offers.find((o) => o.id === q.toUpperCase()),
    ),
    img: photo(p)?.path,
  });
  const guides = c.content
    .filter(
      (v) =>
        v.kind === "guide" &&
        (v.title.toLowerCase().includes(q.toLowerCase()) ||
          v.links.some((k) => products.some((p) => p.sku === k))),
    )
    .map((g) => ({ text: g.title, url: "/guides/" + g.slug, img: "" }))
    .slice(0, 2);
  const groups = [
    {
      label: "Product series",
      items: groupSeries(matches)
        .filter(([p]) =>
          (p.brand + " " + p.family)
            .toLowerCase()
            .includes(q.trim().toLowerCase()),
        )
        .slice(0, 2)
        .map(([p]) => ({
          text: p.brand + " " + p.family,
          url: seriesPath(p),
          img: "",
        })),
    },
    { label: "Products", items: products.map(hit) },
    { label: "Accessories & spares", items: spares.map(hit) },
    { label: "Guides", items: guides },
  ];
  const all = groups.flatMap((g) => g.items);
  return (
    <form
      action="/search"
      className="search"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
      onSubmit={(e) => {
        if (open && all[index]) {
          e.preventDefault();
          location.assign(all[index].url);
        }
      }}
    >
      <button aria-label="Search">
        <Search size={21} />
      </button>
      <input
        value={q}
        type="text"
        name="q"
        autoComplete="off"
        aria-label="Search products"
        onFocus={() => show(true)}
        onChange={(e) => {
          set(e.target.value);
          pick(-1);
          show(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") show(false);
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show(true);
            pick(
              Math.max(
                0,
                Math.min(
                  all.length - 1,
                  index + (e.key === "ArrowDown" ? 1 : -1),
                ),
              ),
            );
          }
        }}
        placeholder="Search products, brands or model numbers…"
      />
      {q && (
        <button aria-label="Clear search" type="button" onClick={() => set("")}>
          <X size={18} />
        </button>
      )}
      {open && q.trim() && (
        <div className="suggest">
          {groups.map(
            (g) =>
              g.items.length > 0 && (
                <div key={g.label}>
                  <div className="kicker">{g.label}</div>
                  {g.items.map((item) => (
                    <a
                      key={item.url}
                      className={item === all[index] ? "focus" : ""}
                      href={item.url}
                    >
                      {item.img && (
                        <img width="35" height="35" alt="" src={item.img} />
                      )}
                      {item.text}
                    </a>
                  ))}
                </div>
              ),
          )}
          {!all.length && <p>No results. Try a model code like LYNX LH19.</p>}
          <button>
            View search results <ArrowRight size={16} />
          </button>
        </div>
      )}
    </form>
  );
}
export function Header() {
  const { b, drawer } = useStore();
  const [mobile, set] = useState(false);
  return (
    <>
      <div className="utility">
        <div className="wrap between">
          <span>
            <Truck size={16} />
            Catalog preview · Prices in EUR
          </span>
          <div>
            <a href="/track">Track order</a>
            <a href="/support">Support</a>
            <span className="private">
              <i />
              Private preview
            </span>
          </div>
        </div>
      </div>
      <header>
        <div className="wrap top">
          <button
            aria-label="Menu"
            className="mobile icon"
            aria-expanded={mobile}
            aria-haspopup="dialog"
            onClick={() => set(true)}
          >
            <Menu />
          </button>
          <Logo />
          <SearchBar />
          <div className="actions">
            <a href={b.compare.length ? compareUrl(b.compare) : "/compare"}>
              <span>
                <ChartNoAxesColumn />
                {b.compare.length > 0 && <b>{b.compare.length}</b>}
              </span>
              Compare
            </a>
            <a href="/saved">
              <span>
                <Heart />
                {b.saved.length > 0 && <b>{b.saved.length}</b>}
              </span>
              Saved
            </a>
            <a href="/account">
              <UserRound />
              Account
            </a>
            <button aria-label="Cart" onClick={() => drawer(true)}>
              <span>
                <ShoppingCart />
                <b>{b.lines.reduce((n, l) => n + l.qty, 0)}</b>
              </span>
              Cart
            </button>
          </div>
        </div>
        <MainNavigation />
        {mobile && (
          <Modal title="Shop" close={() => set(false)}>
            <MobileNavigation close={() => set(false)} />
          </Modal>
        )}
      </header>
    </>
  );
}
export function Footer() {
  const { c } = useStore();
  return (
    <footer>
      <div className="wrap">
        <div className="foot">
          <div>
            <Logo />
            <p>Thermal imaging and precision optics.</p>
          </div>
          <div>
            <b>Shop</b>
            <a href="/shop">All products</a>
            <a href="/series">Product series</a>
            <a href="/compare">Compare models</a>
            <a href="/guides">Buying guides</a>
          </div>
          <div>
            <b>Orders</b>
            <a href="/track">Order lookup</a>
            <a href="/shipping">Shipping</a>
            <a href="/returns">Returns</a>
            <a href="/warranty">Warranty</a>
          </div>
          <div>
            <b>Help</b>
            <a href="/care">Product care</a>
            <a href="/support">Owner support</a>
            <a href="/contact">Contact</a>
            <a href="/admin">Administration</a>
          </div>
        </div>
        <div className="between legal">
          <span>{c.settings.brand} · EUR · Private catalog preview</span>
          <div>
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
