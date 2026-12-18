import { db } from "../lib/db";
import { origin } from "../lib/seo";
import { href } from "../lib/model";
const base = origin();
async function check() {
  if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
    throw Error("This readiness check is local only");
  const problems: string[] = [];
  const robots = await (await fetch(base + "/robots.txt")).text();
  if (
    /^Disallow: \/\s*$/m.test(robots) ||
    robots.includes("Disallow: /products")
  )
    problems.push("Robots rules block crawling.");
  const sitemap = await (await fetch(base + "/sitemap.xml")).text();
  for (const p of db().catalog().products) {
    const url = base + href(p),
      res = await fetch(url),
      html = await res.text();
    if (!res.ok || res.url !== url) problems.push("Unavailable URL " + p.sku);
    if (
      /noindex/i.test(res.headers.get("X-Robots-Tag") || "") ||
      /name="robots"[^>]*noindex/i.test(html)
    )
      problems.push("Noindex " + p.sku);
    const canon = [...html.matchAll(/rel="canonical" href="([^"]+)"/g)];
    if (canon.length !== 1 || canon[0][1] !== url)
      problems.push("Canonical conflict " + p.sku);
    if (!sitemap.includes("<loc>" + url + "</loc>"))
      problems.push("Missing sitemap entry " + p.sku);
    const json = html.match(
      /type="application\/ld\+json">([\s\S]*?)<\/script>/,
    );
    const item = json && JSON.parse(json[1])[0];
    for (const o of p.offers)
      if (
        !item?.offers?.some(
          (v: { sku: string; price: string }) =>
            v.sku === o.id && v.price === (o.priceCents / 100).toFixed(2),
        )
      )
        problems.push("Stale metadata " + o.id);
    if (p.references?.length)
      problems.push("Imported reference awaiting approval " + p.sku);
    if (p.demo) problems.push("Demo fixture " + p.sku);
  }
  if (problems.length) {
    console.log("Launch blocked. " + problems.length + " findings.");
    console.log(problems.join("\n"));
    process.exitCode = 1;
  } else
    console.log("Technical checks passed. Merchant review still required.");
}
void check();
