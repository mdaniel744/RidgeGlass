"use client";
import { useState } from "react";
import { ArrowUpRight, ArrowRight, Search } from "lucide-react";
import { useStore } from "./store";
import { collectionPath, seriesPath, groupSeries } from "@/lib/departments";
import { slug } from "@/lib/model";
export function SeriesIndex() {
  const { c } = useStore();
  const [query, setQuery] = useState("");
  const brands = [...new Set(c.products.map((p) => p.brand))].sort();
  const words = query.trim().toLowerCase().split(/\s+/);
  const models = c.products.filter((p) =>
    words.every((w) =>
      (p.name + " " + p.family + " " + p.category.replaceAll("-", " "))
        .toLowerCase()
        .includes(w),
    ),
  );
  return (
    <>
      <div className="directory-head">
        <p aria-live="polite">
          {groupSeries(models).length} series · {models.length}{" "}
          {models.length === 1 ? "model" : "models"}
        </p>
        <label>
          <Search size={19} />
          <input
            type="search"
            aria-label="Filter product series"
            value={query}
            placeholder="Brand, series or model"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {!models.length && (
        <p>
          No matching series.{" "}
          <button className="link" onClick={() => setQuery("")}>
            Clear search
          </button>
        </p>
      )}
      <div className="directory">
        {brands.map((brand) => {
          const available = models.filter((p) => p.brand === brand);
          if (!available.length) return null;
          return (
            <section key={brand}>
              <h2>
                <a href={"/brands/" + slug(brand)}>
                  {brand} <ArrowUpRight size={20} />
                </a>
              </h2>
              {c.categories.map((cat) => {
                const series = groupSeries(
                  available.filter((p) => p.category === cat.slug),
                );
                if (!series.length) return null;
                return (
                  <div key={cat.slug}>
                    <a
                      className="directory-cat"
                      href={collectionPath(cat.slug, brand)}
                    >
                      {cat.menuLabel} <ArrowRight size={14} />
                    </a>
                    <div className="family-list">
                      {series.map(([p]) => (
                        <a key={seriesPath(p)} href={seriesPath(p)}>
                          {p.family}{" "}
                          <span>
                            {
                              c.products.filter(
                                (v) => seriesPath(v) === seriesPath(p),
                              ).length
                            }
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </>
  );
}
