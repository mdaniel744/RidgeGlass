"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { SlidersHorizontal, X, ArrowRight, ChevronRight } from "lucide-react";
import {
  type Product,
  type Offer,
  labels,
  specNames,
  matches,
  priceBounds,
  slug,
  search,
} from "@/lib/model";
import { useStore, Card, Modal, Empty } from "./store";
import {
  groups,
  inGroup,
  groupSeries,
  seriesPath,
  collectionPath,
} from "@/lib/departments";
const filterNames: Record<string, string> = {
  category: "Category",
  brand: "Brand",
  family: "Product series",
  price: "Price",
  ...specNames,
};
export function CatalogView({
  category,
  brand,
  series,
  saved = false,
  query = false,
}: {
  category?: string;
  brand?: string;
  series?: string;
  saved?: boolean;
  query?: boolean;
}) {
  const { c, b } = useStore(),
    [draw, set] = useState(false);
  const params = useSearchParams(),
    q = query ? params.get("q") || "" : "",
    group = params.get("group") || "",
    sort = params.get("sort") || "";
  const cat = c.categories.find((a) => a.slug === category);
  const title =
    (series ? brand + " " + series : "") ||
    cat?.name ||
    brand ||
    (saved
      ? "Saved items"
      : query
        ? q
          ? "Results for “" + q + "”"
          : "Search products"
        : groups[group] || "All products");
  const base = search(
    c.products.filter(
      (p) =>
        (p.lifecycle === "current" || (query && q) || saved) &&
        (!saved ||
          b.saved.includes(p.sku) ||
          p.offers.some((o) => b.saved.includes(o.id))) &&
        (!category || category === p.category) &&
        (!brand || brand === p.brand) &&
        (!series || p.family === series) &&
        inGroup(p.category, group),
    ),
    q,
  );
  const filters = Object.fromEntries(
    Object.keys(filterNames).map((k) => [k, params.getAll(k)]),
  );
  const all = base.flatMap((p) =>
    (p.offers.length ? p.offers : [undefined])
      .filter(
        (o) =>
          !saved ||
          !o ||
          b.saved.includes(o.condition === "new" ? p.sku : o.id),
      )
      .map((o) => ({
        p,
        o,
        keys: {
          ...labels(p, o, c),
          family: p.brand + " " + p.family,
        } as Record<string, string>,
      })),
  );
  const active = Object.entries(filters).flatMap(([k, vs]) =>
    vs.map((v) => [k, v]),
  );
  const found: { p: Product; o: Offer | undefined }[] = [];
  for (const p of base) {
    const opts = all.filter((r) => r.p === p && matches(r.keys, filters));
    if (sort === "high" || sort === "low")
      opts.sort(
        (a, b) =>
          ((a.o?.priceCents || 0) - (b.o?.priceCents || 0)) *
          (sort === "low" ? 1 : -1),
      );
    if (opts.length)
      found.push({
        p,
        o: (opts.find((r) => r.o?.id === q.toUpperCase()) || opts[0]).o,
      });
  }
  if (sort === "low" || sort === "high")
    found.sort((a, b) => {
      const high = sort === "high";
      const price = (r: typeof a) =>
        r.o?.priceCents ??
        priceBounds(r.p)[high ? 1 : 0] ??
        (high ? -Infinity : Infinity);
      return (price(a) - price(b)) * (high ? -1 : 1);
    });
  if (sort === "name") found.sort((a, b) => a.p.name.localeCompare(b.p.name));
  const pages = Math.max(1, Math.ceil(found.length / 12)),
    page = Math.max(
      1,
      Math.min(pages, parseInt(params.get("page") || "1") || 1),
    );
  function url(k: string, v = "") {
    const ps = new URLSearchParams(params.toString());
    ps.delete("page");
    if (k === "clear") Object.keys(filters).forEach((k) => ps.delete(k));
    else if (k === "page" || k === "sort") {
      if (v) ps.set(k, v);
      else ps.delete(k);
    } else if (ps.getAll(k).includes(v)) ps.delete(k, v);
    else ps.append(k, v);
    return "?" + ps.toString();
  }
  function change(k: string, v = "") {
    history.pushState(null, "", url(k, v));
  }
  const scopeBrand =
    brand || (filters.brand.length === 1 ? filters.brand[0] : undefined);
  const choices = c.categories.filter((v) => {
    if (!inGroup(v.slug, group)) return false;
    return c.products.some(
      (p) =>
        p.lifecycle === "current" &&
        p.category === v.slug &&
        (!scopeBrand || p.brand === scopeBrand),
    );
  });
  const sidebar = (
    <div className="filters">
      <div className="between">
        <b>Filters</b>
        <button className="link" onClick={() => change("clear")}>
          Clear all
        </button>
      </div>
      {Object.entries(filterNames).map(([k, name], i) => {
        if (
          (category && k === "category") ||
          (brand && k === "brand") ||
          (series && k === "family")
        )
          return null;
        const values = [
          ...new Set(
            all.flatMap((a) => a.keys[k]?.split("|") || []).filter(Boolean),
          ),
        ];
        if (
          !values.length ||
          (values.length === 1 && (k === "category" || k === "family"))
        )
          return null;
        return (
          <details
            key={k}
            open={
              i < 2 ||
              k === "price" ||
              (k === "family" && !!scopeBrand) ||
              !!filters[k].length
            }
          >
            <summary>{name}</summary>
            {values.map((v) => {
              const count = new Set(
                all
                  .filter(
                    (a) =>
                      a.keys[k]?.split("|").includes(v) &&
                      matches(a.keys, filters, k),
                  )
                  .map((a) => a.p.sku),
              ).size;
              if (
                k === "family" &&
                scopeBrand &&
                !v.startsWith(scopeBrand + " ") &&
                !filters[k].includes(v)
              )
                return null;
              return (
                <label key={v}>
                  <input
                    type="checkbox"
                    checked={filters[k].includes(v)}
                    onChange={() => change(k, v)}
                  />
                  {k === "family" && brand ? v.slice(brand.length + 1) : v}
                  <small>{count}</small>
                </label>
              );
            })}
          </details>
        );
      })}
    </div>
  );
  return (
    <>
      <div className="crumb">
        <a href="/">Home</a>
        <ChevronRight />
        {category || brand || group ? <a href="/shop">Shop</a> : "Shop"}
        {series && brand && (
          <>
            <ChevronRight />
            <a href="/series">Series</a>
            <ChevronRight />
            <a href={"/brands/" + slug(brand)}>{brand}</a>
          </>
        )}
      </div>
      <h1>{title}</h1>
      {query && !q && (
        <p>Search above by model, brand or part number. Try LYNX LH19.</p>
      )}
      {!saved && !query && !series && (
        <div className="pillrow">
          {choices.map((v) => (
            <a
              key={v.slug}
              className={v.slug === category ? "on" : ""}
              href={collectionPath(v.slug, scopeBrand)}
            >
              {v.menuLabel}
            </a>
          ))}
        </div>
      )}
      {!saved && !query && !series && scopeBrand && (
        <div className="family-list">
          <b>{scopeBrand} series</b>
          {groupSeries(base.filter((p) => p.brand === scopeBrand)).map(
            ([p, ...rest]) => (
              <a key={seriesPath(p)} href={seriesPath(p)}>
                {p.family} <span>{rest.length + 1}</span>
              </a>
            ),
          )}
        </div>
      )}
      {saved && !base.length ? (
        <Empty
          title="Nothing saved yet"
          body="Use the heart on a product to keep it here."
        />
      ) : (
        <div className="catalog">
          <aside>{sidebar}</aside>
          <section>
            <div className="between results">
              <button className="linebtn mobile" onClick={() => set(true)}>
                <SlidersHorizontal size={17} />
                Filters {active.length || ""}
              </button>
              <span aria-live="polite">
                {found.length} {found.length === 1 ? "model" : "models"}
              </span>
              <select
                aria-label="Sort products"
                value={sort}
                onChange={(e) => change("sort", e.target.value)}
              >
                <option value="">Relevance</option>
                <option value="low">Price low to high</option>
                <option value="high">Price high to low</option>
                <option value="name">Name A–Z</option>
              </select>
            </div>
            {!!active.length && (
              <div className="row chips">
                {active.map(([k, v]) => (
                  <button key={k + v} onClick={() => change(k, v)}>
                    {v} <X size={14} />
                  </button>
                ))}
              </div>
            )}
            {found.length ? (
              <div className="grid">
                {found.slice((page - 1) * 12, page * 12).map((r) => (
                  <Card key={r.p.sku} {...r} />
                ))}
              </div>
            ) : (
              <>
                <button className="link" onClick={() => change("clear")}>
                  Clear filters <ArrowRight size={16} />
                </button>
                <Empty
                  title="No matching products"
                  body="Check the part number or remove a filter to widen the search."
                />
              </>
            )}
            {pages > 1 && (
              <div className="pages">
                {Array.from({ length: pages }, (_, i) => (
                  <a
                    aria-current={page === i + 1 ? "page" : undefined}
                    key={i}
                    href={url("page", String(i + 1))}
                  >
                    {i + 1}
                  </a>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
      {draw && (
        <Modal title="Filter products" close={() => set(false)}>
          {sidebar}
          <button className="btn full stick" onClick={() => set(false)}>
            Show {found.length} results
          </button>
        </Modal>
      )}
    </>
  );
}
