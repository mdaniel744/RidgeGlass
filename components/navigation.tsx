"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Grid2X2,
  ScanSearch,
  Scale,
  UserRound,
  Truck,
  Headphones,
  X,
} from "lucide-react";
import { compareUrl, photo, slug, type Product } from "@/lib/model";
import {
  departments,
  groupSeries,
  seriesPath,
  inGroup,
} from "@/lib/departments";
import { useStore } from "./store";

type Panel = "categories" | "brands";
const sections = [
  {
    title: "Handheld observation",
    categories: [
      "thermal-monoculars",
      "thermal-binoculars",
      "multispectral-binoculars",
    ],
  },
  {
    title: "Cameras & digital optics",
    categories: [
      "marine-cameras",
      "aerial-cameras",
      "digital-day-night-scopes",
    ],
  },
  {
    title: "Scopes & clip-ons",
    categories: [
      "thermal-riflescopes",
      "thermal-clip-ons",
      "night-vision-clip-ons",
    ],
  },
];
const brandUrl = (brand: string) => "/brands/" + slug(brand);
function useNavigationData() {
  const { c } = useStore();
  const products = c.products.filter(
    (p) => p.lifecycle === "current" && p.status === "published",
  );
  const brands = Array.from(new Set(products.map((p) => p.brand))).sort();
  return { products, brands, categories: c.categories };
}
function Thumbnail({ product }: { product: Product }) {
  const src = photo(product)?.path;
  return (
    <span className="nav-thumb">
      {src && <img src={src} width="88" height="66" loading="lazy" alt="" />}
    </span>
  );
}
function CategoryPanel() {
  const { products, categories } = useNavigationData();
  return (
    <div className="nav-columns">
      {sections.map((section) => {
        const items = section.categories.flatMap((key) => {
          const cat = categories.find((c) => c.slug === key);
          const models = products.filter((p) => p.category === key);
          if (!cat || !models.length) return [];
          const picture =
            models.find((p) => departments.some(([, sku]) => p.sku === sku)) ||
            models[0];
          return [
            <a key={key} href={"/collections/" + key} className="nav-leaf">
              <Thumbnail product={picture} />
              <span>
                <strong>{cat.menuLabel}</strong>
                <small>
                  {models.length} {models.length === 1 ? "model" : "models"} ·{" "}
                  {groupSeries(models).length} series
                </small>
              </span>
              <ChevronRight size={16} />
            </a>,
          ];
        });
        return (
          items.length > 0 && (
            <div key={section.title} className="nav-section">
              <div className="nav-caption">{section.title}</div>
              {items}
            </div>
          )
        );
      })}
    </div>
  );
}
function BrandPanel({ mobile = false }: { mobile?: boolean }) {
  const { products, brands, categories } = useNavigationData();
  const path = usePathname();
  const initial =
    brands.find((b) => brandUrl(b) === path) ||
    products.find(
      (p) => seriesPath(p) === path || "/products/" + p.slug === path,
    )?.brand ||
    brands[0];
  const [selected, select] = useState(initial);
  return (
    <div className={mobile ? "nav-columns" : "brand-choice"}>
      {!mobile && (
        <div className="brand-select">
          <div className="nav-caption">Choose a brand</div>
          {brands.map((b) => (
            <button
              key={b}
              data-brand={b}
              aria-pressed={selected === b}
              onClick={() => select(b)}
            >
              {b}
              <span>{products.filter((p) => p.brand === b).length}</span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
      )}
      {brands
        .filter((b) => mobile || b === selected)
        .map((brand) => {
          const models = products.filter((p) => p.brand === brand);
          const brandFilter = "brand=" + encodeURIComponent(brand);
          const mark = (
            <>
              {" "}
              <Thumbnail
                product={models.find((p) => p.kind === "device") || models[0]}
              />
              <span>
                {brand}
                <small>
                  {models.length} {models.length === 1 ? "product" : "products"}
                </small>
              </span>
            </>
          );
          const links = (
            <>
              {" "}
              {categories
                .filter((cat) => cat.kind === "device")
                .map((cat) => {
                  const families = Array.from(
                    new Set(
                      models
                        .filter((p) => p.category === cat.slug)
                        .map((p) => p.family),
                    ),
                  );
                  const url = "/collections/" + cat.slug + "?" + brandFilter;
                  return (
                    families.length > 0 && (
                      <div className="nav-series" key={cat.slug}>
                        <a href={url}>{cat.menuLabel}</a>
                        <span>
                          {families.map((family) => (
                            <a
                              key={family}
                              aria-label={
                                brand +
                                " " +
                                family +
                                " series, " +
                                cat.menuLabel
                              }
                              href={seriesPath(
                                models.find((p) => p.family === family)!,
                              )}
                            >
                              {family}
                            </a>
                          ))}
                        </span>
                      </div>
                    )
                  );
                })}
            </>
          );
          if (mobile)
            return (
              <details key={brand} name="mobile-brand" className="nav-section">
                <summary className="nav-brand">
                  {mark}
                  <ChevronDown size={20} />
                </summary>
                <a className="nav-addons" href={brandUrl(brand)}>
                  All {brand} products <ArrowRight size={16} />
                </a>
                {links}
              </details>
            );
          return (
            <div key={brand} className="nav-section">
              <a className="nav-brand" href={brandUrl(brand)}>
                {mark}
                <ArrowUpRight size={19} />
              </a>
              {links}
            </div>
          );
        })}
    </div>
  );
}
function ViewAll() {
  const { products } = useNavigationData();
  return (
    <a className="nav-all" href="/shop">
      All products <span>{products.length}</span>
      <ArrowRight size={16} />
    </a>
  );
}
function PanelFooter({ panel }: { panel: Panel }) {
  const { brands } = useNavigationData();
  const { b } = useStore();
  return (
    <div className="nav-base">
      <ViewAll />
      {panel === "categories" ? (
        <>
          <span className="nav-by">Shop by brand</span>
          {brands.map((brand) => (
            <a key={brand} href={brandUrl(brand)}>
              {brand}
            </a>
          ))}
        </>
      ) : (
        <a href={b.compare.length ? compareUrl(b.compare) : "/compare"}>
          <Scale size={17} /> Compare models
        </a>
      )}
      <a href="/series">
        <ScanSearch size={17} />
        Product series
      </a>
    </div>
  );
}
export function MainNavigation() {
  const [open, setOpen] = useState<Panel | null>(null);
  const bar = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pinned = useRef(false);
  const path = usePathname(),
    group = useSearchParams().get("group");
  const { products } = useNavigationData();
  const current =
    products.find((p) => path === "/products/" + p.slug)?.category ||
    path.split("/collections/")[1];
  function cancelTimer() {
    clearTimeout(timer.current);
  }
  const close = useCallback(() => {
    clearTimeout(timer.current);
    pinned.current = false;
    setOpen(null);
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 990px)");
    function dismiss(e: Event) {
      if (e.target instanceof Node && !bar.current?.contains(e.target)) close();
    }
    function escape(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape" && open) {
        if (bar.current?.contains(document.activeElement))
          bar.current
            .querySelector<HTMLButtonElement>('[aria-expanded="true"]')
            ?.focus();
        close();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    media.addEventListener("change", close);
    return () => {
      cancelTimer();
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
      media.removeEventListener("change", close);
    };
  }, [open, close]);
  function reveal(which: Panel) {
    cancelTimer();
    pinned.current = true;
    setOpen(which);
  }
  function arrow(e: KeyboardEvent<HTMLButtonElement>, which: Panel) {
    if (e.key !== "ArrowDown") return;
    e.preventDefault();
    reveal(which);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLAnchorElement>("#nav-" + which + " a")
        ?.focus(),
    );
  }
  function disclosure(which: Panel) {
    const isShop = which === "categories",
      active = open === which;
    return (
      <div
        className="nav-disclosure"
        onPointerEnter={(e) => {
          if (
            e.pointerType !== "mouse" ||
            pinned.current ||
            bar.current?.contains(document.activeElement) ||
            document.activeElement?.matches("input")
          )
            return;
          cancelTimer();
          timer.current = setTimeout(() => setOpen(which), 260);
        }}
        onPointerLeave={() => {
          cancelTimer();
          if (!pinned.current) timer.current = setTimeout(close, 160);
        }}
        onFocus={() => {
          if (open && open !== which) close();
        }}
      >
        <button
          className={isShop ? "nav-shop" : "nav-brands"}
          aria-expanded={active}
          aria-controls={"nav-" + which}
          onClick={() => {
            if (active && pinned.current) close();
            else reveal(which);
          }}
          onKeyDown={(e) => arrow(e, which)}
        >
          {isShop && <Grid2X2 size={17} />}
          {isShop ? "Shop all" : "Brands"} <ChevronDown size={15} />
        </button>
        <div className="nav-flyout" id={"nav-" + which} hidden={!active}>
          <div className="nav-body">
            {isShop ? <CategoryPanel /> : <BrandPanel />}
            <button
              className="nav-dismiss"
              aria-label="Close menu"
              onClick={() => {
                bar.current
                  ?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')
                  ?.focus();
                close();
              }}
            >
              <X size={19} />
            </button>
          </div>
          <PanelFooter panel={which} />
        </div>
      </div>
    );
  }
  return (
    <nav className="desktop" aria-label="Main" ref={bar}>
      <div className="wrap nav-bar">
        {disclosure("categories")}
        {departments.map(([label, , url]) => {
          const part = url.split("=")[1];
          const active = part
            ? group === part || (!!current && inGroup(current, part))
            : !!current && url === "/collections/" + current;
          return (
            <a
              className="nav-shortcut"
              key={label}
              href={url}
              data-active={active || undefined}
              onFocus={close}
            >
              {label}
            </a>
          );
        })}
        {disclosure("brands")}
        <a
          href="/guides"
          className="nav-shortcut"
          data-active={path.startsWith("/guides") || undefined}
          onFocus={close}
        >
          <BookOpen size={16} />
          Guides
        </a>
        <a className="nav-finder" onFocus={close} href="/series">
          <ScanSearch size={18} />
          Product series
        </a>
      </div>
    </nav>
  );
}
export function MobileNavigation({ close }: { close: () => void }) {
  const [panel, setPanel] = useState<Panel | "tools">("categories");
  const mobileNav = useRef<HTMLElement>(null);
  function choose(tab: Panel | "tools") {
    mobileNav.current?.closest("dialog")?.scrollTo(0, 0);
    setPanel(tab);
  }
  const { b } = useStore();
  useEffect(() => {
    const media = window.matchMedia("(min-width: 991px)");
    const resize = () => {
      if (media.matches) close();
    };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, [close]);
  return (
    <nav ref={mobileNav} className="nav-mobile" aria-label="Mobile">
      <div className="nav-toggle">
        <button
          aria-pressed={panel === "categories"}
          onClick={() => choose("categories")}
        >
          Categories
        </button>
        <button
          aria-pressed={panel === "brands"}
          onClick={() => choose("brands")}
        >
          Brands
        </button>
        <button
          aria-pressed={panel === "tools"}
          onClick={() => choose("tools")}
        >
          Tools & help
        </button>
      </div>
      {panel !== "tools" && <ViewAll />}
      {panel === "categories" && <CategoryPanel />}
      {panel === "brands" && <BrandPanel mobile />}
      {panel === "tools" && (
        <div className="nav-tools">
          <a href="/series">
            <ScanSearch />
            Product series
          </a>
          <a href={b.compare.length ? compareUrl(b.compare) : "/compare"}>
            <Scale />
            Compare models{" "}
            {b.compare.length > 0 && "(" + b.compare.length + ")"}
          </a>
          <a href="/guides">
            <BookOpen />
            Buying guides
          </a>
          <a href="/account">
            <UserRound />
            Account & orders
          </a>
          <a href="/track">
            <Truck />
            Track order
          </a>
          <a href="/support">
            <Headphones />
            Owner support
          </a>
        </div>
      )}
    </nav>
  );
}
