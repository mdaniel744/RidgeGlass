"use client";
import { useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ShoppingBag,
  ArrowRight,
} from "lucide-react";
import {
  type Product,
  type Offer,
  href,
  slug,
  priceText,
  money,
  available,
  specNames,
  spec,
} from "@/lib/model";
import { seriesPath, collectionPath } from "@/lib/departments";
import { useStore, Choose, Modal, Ask, Grid } from "./store";
function Gallery({ p, o }: { p: Product; o?: Offer }) {
  const media = p.media.filter(
    (m) => m.offer === (o?.condition === "used" ? o.id : undefined),
  );
  const [i, set] = useState(0),
    [zoom, open] = useState(false),
    [big, enlarge] = useState(false),
    start = useRef(0);
  const step = (d: number) => {
    set((i + d + media.length) % media.length);
    enlarge(false);
  };
  const m = media[i];
  if (!m) return null;
  const stage = (full: boolean) => (
    <div
      className={
        "stage " + (full ? "large " : "") + (big && full ? "magnified" : "")
      }
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const d = e.changedTouches[0].clientX - start.current;
        if (Math.abs(d) > 45 && !big) step(d < 0 ? 1 : -1);
      }}
    >
      <button
        className="mainshot"
        aria-label={full ? "Toggle magnification" : "Zoom product image"}
        onClick={() => (full ? enlarge(!big) : open(true))}
      >
        <img src={m.path} alt={m.alt} width="560" height="560" />
        {!full && <Maximize2 size={21} />}
      </button>
      {media.length > 1 && (
        <>
          <button
            aria-label="Previous photo"
            className="prev icon"
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next photo"
            className="next icon"
            onClick={() => step(1)}
          >
            <ChevronRight />
          </button>
        </>
      )}
    </div>
  );
  return (
    <div
      className="gallery"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
    >
      {stage(false)}
      {media.length > 1 && (
        <div className="thumbs">
          {media.map((m, j) => (
            <button key={m.path} aria-pressed={i === j} onClick={() => set(j)}>
              <img src={m.path} width="72" height="72" alt={m.alt} />
            </button>
          ))}
        </div>
      )}
      {zoom && (
        <Modal
          wide
          title={p.model}
          close={() => {
            open(false);
            enlarge(false);
          }}
        >
          {stage(true)}
        </Modal>
      )}
    </div>
  );
}
export function Detail({ p, offer }: { p: Product; offer?: string }) {
  const { c, busy, add } = useStore();
  const o = p.offers.find((x) => x.id === offer) || p.offers[0];
  const cat = c.categories.find((v) => v.slug === p.category);
  const siblings = c.products.filter((v) => seriesPath(v) === seriesPath(p));
  const related = c.products
    .filter((v) => v.category === p.category && seriesPath(v) !== seriesPath(p))
    .sort((a, b) => Number(b.brand === p.brand) - Number(a.brand === p.brand))
    .slice(0, 4);
  const range = (p.references?.length || 0) > 1;
  const brandPath = "/brands/" + slug(p.brand);
  return (
    <>
      <nav className="crumb" aria-label="Breadcrumb">
        <a href="/shop">Shop</a>
        <ChevronRight />
        <a href={brandPath}>{p.brand}</a>
        <ChevronRight />
        <a href={collectionPath(p.category, p.brand)}>{cat?.name}</a>
        <ChevronRight />
        <a href={seriesPath(p)}>{p.family}</a>
      </nav>
      <section className="pdp">
        <div className="visual">
          <Gallery key={p.sku} p={p} o={o} />
        </div>
        <div className="summary">
          <div className="between">
            <a className="kicker" href={brandPath}>
              {p.brand}
            </a>
            <div className="row">
              <Choose p={p} o={o} />
              <Choose p={p} o={o} heart />
            </div>
          </div>
          <h1>{p.name}</h1>
          <p>{p.summary}</p>
          {siblings.length > 1 && (
            <>
              <div className="between">
                <b>Model</b>
                <a className="link" href={seriesPath(p)}>
                  All {p.family} models <ArrowRight size={15} />
                </a>
              </div>
              <div className="models">
                {siblings.map((v) => (
                  <a
                    aria-current={v.sku === p.sku ? "page" : undefined}
                    href={href(v)}
                    key={v.sku}
                  >
                    {v.model}
                  </a>
                ))}
              </div>
            </>
          )}
          <div className="buyprice">
            <strong>{priceText(p, o)}</strong>
            <small>
              {range
                ? "Two source listings give different prices for this model. Confirm the variant and price before ordering."
                : o
                  ? "Reference price in EUR · Stock and checkout are simulated."
                  : "The source listing has no price. Ask about this model."}
            </small>
          </div>
          {available(p, o) && o ? (
            <button
              disabled={busy}
              className="btn full"
              onClick={() => add([{ id: o.id, qty: 1, price: o.priceCents }])}
            >
              <ShoppingBag size={18} />
              Add to cart
            </button>
          ) : (
            <Ask model={p.name} />
          )}
          <h3>Model details</h3>
          <div className="spec between">
            Brand <a href={brandPath}>{p.brand}</a>
          </div>
          <div className="spec between">
            Model <b>{p.model}</b>
          </div>
          {Object.entries(p.attributes)
            .filter(([, v]) => v != null)
            .map(([k, v]) => (
              <div key={k} className="spec between">
                {specNames[k] || k}
                <b>
                  {k === "series" ? (
                    <a href={seriesPath(p)}>{p.family}</a>
                  ) : k === "deviceType" ? (
                    <a href={collectionPath(p.category)}>{spec(k, v)}</a>
                  ) : (
                    spec(k, v)
                  )}
                </b>
              </div>
            ))}
          {p.references && (
            <details className="listing-info">
              <summary>Catalog sources</summary>
              {p.references.map((r, i) => (
                <a key={r.url} href={r.url} rel="noreferrer" target="_blank">
                  Jagdsaison24 · Listing {i + 1} ·{" "}
                  {r.priceCents === null
                    ? "Price on request"
                    : money(r.priceCents)}{" "}
                  · {r.captured} <ArrowRight size={15} />
                </a>
              ))}
            </details>
          )}
        </div>
      </section>
      {!!related.length && (
        <section className="section">
          <div className="between heading">
            <h2>More {cat?.name.toLowerCase()}</h2>
            <a href={collectionPath(p.category)}>
              View all <ArrowRight size={17} />
            </a>
          </div>
          <Grid products={related} />
        </section>
      )}
    </>
  );
}
