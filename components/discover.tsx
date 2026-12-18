"use client";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Scale,
  Link2,
  X,
  Plus,
} from "lucide-react";
import {
  priceText,
  bySku,
  href,
  photo,
  offerOf,
  slug,
  spec,
  specNames,
  compareUrl,
  sampleModels,
  type Product,
} from "@/lib/model";
import { Grid, ProductImage, useStore } from "./store";
import { departments, groupSeries } from "@/lib/departments";
export function Home() {
  const { c } = useStore(),
    featured = c.settings.featured
      .map((k) => bySku(c, k))
      .filter((p): p is Product => !!p && p.lifecycle === "current");
  return (
    <>
      <section className="hero">
        <picture>
          <source media="(max-width:680px)" srcSet="/lake-small.webp" />
          <img
            src="/lake.webp"
            width={2172}
            height={724}
            alt="Tripod-mounted thermal observation scope above a forest lake at dusk"
            fetchPriority="high"
          />
        </picture>
        <div className="wrap">
          <div className="heroText">
            <div className="eyebrow">Thermal observation</div>
            <h1>
              A wider view or
              <br />a closer look?
            </h1>
            <p>Find the right optics for the way you observe.</p>
            <div className="row">
              <a href="/collections/thermal-monoculars" className="btn white">
                Explore monoculars <ArrowRight size={18} />
              </a>
              <a className="btn glass" href={compareUrl(sampleModels)}>
                <Scale size={18} />
                Compare models
              </a>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap categories">
        <div className="between heading">
          <h2>Shop by category</h2>
          <a href="/shop">
            View all products <ArrowRight size={17} />
          </a>
        </div>
        <div className="departments">
          {departments.map(([title, key, url]) => {
            const p =
              bySku(c, key) ||
              c.products.find((x) => x.category === url.split("/")[2]);
            return (
              p && (
                <a key={key} href={url}>
                  <div>
                    <img
                      width="380"
                      height="380"
                      alt={photo(p)?.alt}
                      src={photo(p)?.path}
                    />
                  </div>
                  <span>
                    {title} <ChevronRight size={16} />
                  </span>
                </a>
              )
            );
          })}
        </div>
      </section>
      <section className="wrap section maker-strip">
        <div className="between heading">
          <h2>Shop by brand</h2>
          <a href="/series">
            All product series <ArrowRight size={17} />
          </a>
        </div>
        <div className="maker-links">
          {[...new Set(c.products.map((p) => p.brand))].sort().map((brand) => {
            const products = c.products.filter((p) => p.brand === brand);
            return (
              <a key={brand} href={"/brands/" + slug(brand)}>
                <b>{brand}</b>
                <small>
                  {products.length} models · {groupSeries(products).length}{" "}
                  series
                </small>
              </a>
            );
          })}
        </div>
      </section>
      <section className="wrap section">
        <div className="between heading">
          <h2>Explore the range</h2>
          <a href="/shop">
            Shop all <ArrowRight size={17} />
          </a>
        </div>
        <Grid products={featured} />
      </section>
      <section className="wrap section">
        <GuideLinks />
      </section>
    </>
  );
}
export function GuideLinks({ standalone = false }: { standalone?: boolean }) {
  const { c } = useStore();
  return (
    <>
      {!standalone && (
        <div className="heading between">
          <h2>Buying guides</h2>
          <a href="/guides">
            All guides <ArrowRight size={17} />
          </a>
        </div>
      )}
      <div className="guideLinks">
        {c.content
          .filter((v) => v.kind === "guide")
          .map((v) => (
            <a key={v.slug} href={"/guides/" + v.slug}>
              <BookOpen size={22} />
              <strong>{v.title}</strong>
              <ArrowUpRight size={20} />
            </a>
          ))}
      </div>
    </>
  );
}
export function Compare({ keys }: { keys: string[] }) {
  const { c, save } = useStore(),
    [imperial, units] = useState(false),
    [diff, toggle] = useState(false),
    [pair, set] = useState(0),
    [copied, copy] = useState(false);
  const models = [
    ...new Set(keys.map((k) => bySku(c, k) || offerOf(c.products, k).p)),
  ]
    .filter((p): p is Product => !!p)
    .slice(0, 4);
  const selectedOffer = (p: Product) =>
    p.offers.find((o) => keys.includes(o.id)) || p.offers[0];
  const chosenKey = (p: Product) =>
    selectedOffer(p)?.condition === "used" ? selectedOffer(p).id : p.sku;
  const mixed = new Set(models.map((p) => p.category)).size > 1;
  const attrs = [
    ...new Set(models.flatMap((p) => Object.keys(p.attributes))),
  ].filter((k) => !mixed || models.every((p) => k in p.attributes));
  const rows = attrs.filter(
    (k) =>
      !diff || new Set(models.map((p) => String(p.attributes[k]))).size > 1,
  );
  async function change(list: string[]) {
    if ((await save({ compare: list })).ok) location.assign(compareUrl(list));
  }
  const pairs = models.flatMap((p, i) =>
    models.slice(i + 1).map((q) => [p, q]),
  );
  const selected = pairs[pair] || models;
  return (
    <>
      <div className="between heading">
        <h1>Compare models</h1>
        {!!models.length && (
          <button
            className="link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  location.origin + compareUrl(models.map(chosenKey)),
                );
                copy(true);
              } catch {
                window.prompt(
                  "Copy link",
                  location.origin + compareUrl(models.map(chosenKey)),
                );
              }
            }}
          >
            <Link2 size={17} />
            {copied ? "Link copied" : "Share comparison"}
          </button>
        )}
      </div>
      <div className="row controls">
        {models.length < 4 && (
          <label className="selectAdd">
            <Plus size={18} />
            <select
              aria-label="Add a model"
              value=""
              onChange={(e) =>
                change([...models.map(chosenKey), e.target.value])
              }
            >
              <option value="" disabled>
                Add a model
              </option>
              {c.products
                .filter((p) => !models.includes(p))
                .map((p) => (
                  <option key={p.sku} value={p.sku}>
                    {p.brand} {p.model}
                  </option>
                ))}
            </select>
          </label>
        )}
        {models.length > 1 && (
          <>
            <label>
              <input
                type="checkbox"
                checked={diff}
                onChange={() => toggle(!diff)}
              />
              Differences only
            </label>
            <button className="linebtn" onClick={() => units(!imperial)}>
              {imperial ? "Use metric" : "Use imperial"}
            </button>
          </>
        )}
        {pairs.length > 1 && (
          <select
            className="pair"
            value={pair}
            aria-label="Which pair to compare"
            onChange={(e) => set(+e.target.value)}
          >
            {pairs.map(([a, b], i) => (
              <option key={i} value={i}>
                {a.model} + {b.model}
              </option>
            ))}
          </select>
        )}
      </div>
      {models.length < 2 && (
        <p>
          Choose two to four models, or{" "}
          <a className="link" href={compareUrl(sampleModels)}>
            compare two HIKMICRO LYNX models
          </a>
          .
        </p>
      )}
      {mixed && (
        <p>
          These designs serve different uses. Thermal models show heat patterns,
          digital night vision uses reflected light and daylight optics magnify
          visible detail. Only shared specifications appear below.
        </p>
      )}
      <div
        className="comparison"
        style={{ "--count": Math.max(2, models.length) } as React.CSSProperties}
      >
        <div className="comphead">
          {models.map((p) => (
            <div
              key={p.sku}
              className={!selected.includes(p) ? "hidePair" : ""}
            >
              <button
                aria-label={"Remove " + p.model}
                onClick={() =>
                  change(models.filter((m) => m !== p).map(chosenKey))
                }
              >
                <X size={17} />
              </button>
              <a href={href(p, selectedOffer(p))}>
                <ProductImage p={p} o={selectedOffer(p)} />
                <b>
                  {p.brand} {p.model}
                </b>
                <span>
                  {priceText(p, selectedOffer(p))} <ArrowUpRight size={15} />
                </span>
              </a>
            </div>
          ))}
        </div>
        {models.length > 1 &&
          rows.map((k) => (
            <div className="compRow" key={k}>
              <h3>{specNames[k] || k}</h3>
              <div>
                {models.map((p) => (
                  <span
                    className={!selected.includes(p) ? "hidePair" : ""}
                    key={p.sku}
                  >
                    {spec(k, p.attributes[k] ?? null, imperial)}
                  </span>
                ))}
              </div>
            </div>
          ))}
      </div>
      {models.length > 1 && !rows.length && (
        <p>
          No {diff ? "differing " : ""}shared specifications. Try other models.
        </p>
      )}
      {!models.length && (
        <Grid
          products={c.products.filter((p) => sampleModels.includes(p.sku))}
        />
      )}
    </>
  );
}
