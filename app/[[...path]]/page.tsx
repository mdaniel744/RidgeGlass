import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { report } from "@/lib/admin";
import { session } from "@/lib/session";
import { basketInfo } from "@/lib/trade";
import {
  type Product,
  bySku,
  slug,
  href,
  photo,
  compareUrl,
  blank,
} from "@/lib/model";
import { terms } from "@/lib/copy";
import { origin, paths, publicMode, structured } from "@/lib/seo";
import { Header, Footer } from "@/components/header";
import { Shop, Ask, Grid } from "@/components/store";
import { Home, Compare, GuideLinks } from "@/components/discover";
import { CatalogView } from "@/components/catalog";
import { Cart, Orders, Checkout, Login } from "@/components/orders";
import { Detail } from "@/components/product";
import { seriesPath } from "@/lib/departments";
import { SeriesIndex } from "@/components/series";
import Admin from "@/components/admin";
export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const titles: Record<string, string> = {
  "": "Thermal optics, night vision and cameras",
  shop: "All optics and cameras",
  guides: "Buying guides",
  search: "Product search",
  saved: "Saved items",
  account: "Your account",
  checkout: "Guest checkout",
  track: "Order lookup",
  cart: "Your cart",
  compare: "Compare models",
  series: "Product series",
  admin: "Store administration",
  confirmation: "Order confirmation",
  contact: "Contact the team",
};
async function resolve(props: Props) {
  const path = (await props.params).path || [],
    [route = "", key] = path,
    qs = await props.searchParams,
    c = db().catalog();
  const product =
    route === "products" ? c.products.find((p) => p.slug === key) : undefined;
  const cat =
    route === "collections"
      ? c.categories.find((a) => a.slug === key)
      : undefined;
  const brand =
    route === "brands"
      ? c.products.find((p) => slug(p.brand) === key)?.brand
      : undefined;
  const series =
    route === "series" && key
      ? c.products.find((p) => seriesPath(p) === "/series/" + key)
      : undefined;
  const page = c.content.find(
    (v) =>
      (v.kind === "guide" ? "guides/" + v.slug : v.slug) === path.join("/"),
  );
  const title =
    (series ? series.brand + " " + series.family : "") ||
    product?.title ||
    product?.name ||
    cat?.name ||
    brand ||
    page?.title ||
    (path.length < 2 && Object.hasOwn(titles, route)
      ? titles[route]
      : undefined);
  const offer = typeof qs.offer === "string" ? qs.offer : undefined;
  return {
    path,
    route,
    key,
    c,
    qs,
    product,
    cat,
    brand,
    series,
    page,
    title,
    offer,
  };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { path, c, product, cat, brand, page, title, qs, offer } =
    await resolve(props);
  const route = path.join("/"),
    canonical = origin() + "/" + route;
  const index =
    publicMode() &&
    paths(c).includes(route) &&
    !Object.keys(qs).some((k) => !k.startsWith("utm_") && k !== "offer");
  const description =
    product?.description ||
    product?.summary ||
    page?.body.split("\n")[0] ||
    (cat
      ? "Explore " +
        cat.name.toLowerCase() +
        " by brand, series and model. Compare specifications and reference prices in euros."
      : "Browse " +
        (brand || "thermal optics and cameras") +
        " by category and series. Compare models and reference prices.");
  const full = (title || "Page unavailable") + " | " + c.settings.brand;
  return {
    title: full,
    description,
    robots: { index, follow: index },
    alternates: { canonical },
    openGraph: {
      title: full,
      description,
      url: canonical,
      images: [
        origin() +
          (product
            ? photo(
                product,
                product.offers.find((o) => o.id === offer),
              ).path
            : "/lake.webp"),
      ],
    },
  };
}
export default async function Page(props: Props) {
  const {
    path,
    route,
    key,
    c,
    qs,
    product,
    cat,
    brand,
    series,
    page,
    title,
    offer,
  } = await resolve(props);
  if (path.length > 2) notFound();
  if (route === "accessory-finder") permanentRedirect("/series");
  if (
    !product &&
    route === "products" &&
    /^(fernmere|cairnwell|orison-field)-/.test(key)
  )
    permanentRedirect("/shop");
  if (!product && route === "products" && key) {
    const target = bySku(c, db().get<string>("redirect", key) || "");
    if (target)
      permanentRedirect(
        href(target) + (offer ? "?offer=" + encodeURIComponent(offer) : ""),
      );
  }
  if (!title) notFound();
  const { user } = await session(),
    info = user ? basketInfo(db(), user.id) : { basket: blank(), discount: 0 };
  const orders =
    user && ["account", "track", "confirmation"].includes(route)
      ? db().orders(user.id)
      : [];
  let body;
  if (!route) body = <Home />;
  else if (product)
    body = (
      <>
        {(!offer || product.offers.some((o) => o.id === offer)) && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(structured(product, c, offer)).replaceAll(
                "<",
                "\\u003c",
              ),
            }}
          />
        )}
        <Detail p={product} offer={offer} />
      </>
    );
  else if (
    series ||
    cat ||
    brand ||
    ["search", "shop", "saved"].includes(route)
  )
    body = (
      <CatalogView
        category={cat?.slug}
        brand={series?.brand || brand}
        series={series?.family}
        query={route === "search"}
        saved={route === "saved"}
      />
    );
  else if (route === "compare")
    body = (
      <Compare
        keys={
          typeof qs.models === "string"
            ? qs.models.split(",")
            : info.basket.compare
        }
      />
    );
  else if (page) {
    const related = page.links
      .map((k) => bySku(c, k))
      .filter((p): p is Product => !!p);
    body = (
      <>
        <div className="article">
          <h1>{page.title}</h1>
          {page.body.split("\n\n").map((v, i) => (
            <p key={i}>{v}</p>
          ))}
          {["shipping", "returns", "terms"].includes(route) && (
            <p>{terms(c.settings)}</p>
          )}
          {page.kind === "guide" && (
            <div className="row">
              {related.filter((p) => p.offers.length).length >= 2 && (
                <a
                  className="btn"
                  href={compareUrl(
                    related.filter((p) => p.offers.length).map((p) => p.sku),
                  )}
                >
                  Compare models
                </a>
              )}
              <a className="link" href="/series">
                Browse series
              </a>
            </div>
          )}
          {route === "support" && (
            <a className="link" href="/series">
              Look up a model by series
            </a>
          )}
          {page.kind === "policy" && (
            <div className="row">
              <a className="link" href="/contact">
                Contact support
              </a>
              <a className="link" href="/track">
                Order lookup
              </a>
            </div>
          )}
        </div>
        {!!related.length && (
          <section className="section">
            <Grid products={related} />
          </section>
        )}
      </>
    );
  } else
    body = (
      <>
        <h1>{title}</h1>
        {route === "cart" ? (
          <Cart />
        ) : route === "checkout" ? (
          <Checkout />
        ) : route === "series" ? (
          <SeriesIndex />
        ) : route === "admin" ? (
          user?.role === "admin" ? (
            <Admin dashboard={report(db(), user)} />
          ) : (
            <>
              <Login admin />
              {user?.email && (
                <p>
                  Administrator access required. Sign out to change account.
                </p>
              )}
            </>
          )
        ) : route === "contact" ? (
          <div className="narrow">
            <Ask />
          </div>
        ) : route === "guides" ? (
          <GuideLinks standalone />
        ) : (
          <Orders orders={orders} page={route} />
        )}
      </>
    );
  return (
    <Shop
      c={c}
      user={user ? { email: user.email, role: user.role } : undefined}
      {...info}
      mini={<Cart mini />}
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main
        id="main"
        className={route ? "wrap page " + (product ? "productpage" : "") : ""}
      >
        {body}
      </main>
      <Footer />
    </Shop>
  );
}
