import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const root = "http://127.0.0.1:4553",
  temp = fs.mkdtempSync(path.resolve(".runtime-browser-"));
const env = {
  ...process.env,
  SITE_ORIGIN: root,
  RIDGE_DB: path.join(temp, "shop.sqlite"),
  PUBLIC_SEO: "false",
  RIDGE_OFFLINE: "1",
  NEXT_TELEMETRY_DISABLED: "1",
};
const seed = JSON.parse(fs.readFileSync("data/catalog.json", "utf8")),
  media = JSON.parse(fs.readFileSync("data/media.json", "utf8"));
const get = async (path) => {
  const r = await fetch(root + path);
  assert.equal(r.status, 200, path);
  return r.text();
};
let server, browser, page;
async function start(mode) {
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "4553",
    ],
    { stdio: "inherit", windowsHide: true, env: { ...env, PUBLIC_SEO: mode } },
  );
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    if (server.exitCode !== null) throw Error("Check test port 4553");
    try {
      if ((await fetch(root + "/robots.txt")).ok) return;
    } catch {}
  }
  throw Error("Server did not start");
}
async function stop() {
  if (server && server.exitCode === null)
    await new Promise((resolve) => {
      server.once("exit", resolve);
      server.kill();
    });
}
const sku = (k) => seed.products.find((p) => p.sku === "RG-" + k);
const pathOf = (k) => "/products/" + sku(k).slug;
const model = "HIKMICRO-LYNX-LH19-3-0",
  other = "HIKMICRO-LYNX-LH25-3-0";
const click = async (s) => {
  await page.waitForSelector(s, { visible: true });
  await page.click(s);
};
const text = async (t) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), {}, t);
const go = async (url) => {
  const r = await page.goto(root + url, { waitUntil: "load" });
  assert.equal(r.status(), 200, url);
  await sleep(300);
};
const nav = async (s) => {
  await Promise.all([page.waitForNavigation({ waitUntil: "load" }), click(s)]);
  await sleep(300);
};
const input = async (selector, value) => {
  await page.click(selector, { clickCount: 3 });
  await page.keyboard.type(value);
};
const assertScreen = async () => {
  const sizes = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    innerWidth,
  ]);
  assert.equal(...sizes);
};
const faults = [];
function watch(p) {
  p.setDefaultTimeout(10000);
  p.on("pageerror", (err) => faults.push(err.message));
}
try {
  const email = "staff@example.invalid";
  const password = execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/setup.ts", "admin", email],
    { env, encoding: "utf8", windowsHide: true },
  )
    .trim()
    .split(/\r?\n/)
    .pop();
  await start("false");
  assert.match(await get("/robots.txt"), /Disallow: \/\s/);
  assert(!(await get("/sitemap.xml")).includes("<loc>"));
  assert.equal(
    (await fetch(root + "/api/store?format=production")).status,
    403,
  );
  const urls = [
    "/",
    "/guides",
    "/shipping",
    "/returns",
    "/warranty",
    "/care",
    "/support",
    "/terms",
    "/privacy",
    "/contact",
    "/shop",
    "/cart",
    "/checkout",
    "/series",
    "/saved",
    "/account",
    "/track",
    "/admin",
    "/compare",
    "/confirmation",
    "/search?q=LYNX",
    ...new Set(seed.products.map((p) => "/brands/" + p.brand.toLowerCase())),
    ...new Set(
      seed.products.map(
        (p) =>
          "/series/" +
          (p.brand + "-" + p.family).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      ),
    ),
    ...seed.categories.map((c) => "/collections/" + c.slug),
  ];
  for (const url of urls) {
    const html = await get(url);
    assert.match(html, /noindex/, url);
    if (/^\/(brands|series|collections)\//.test(url))
      assert(!html.includes("No matching products"), url);
  }
  console.log("Verified all brand, category and series routes");
  for (const m of media) {
    const imagePath = fs.existsSync(path.join("public", m.path))
      ? m.path
      : "/catalog-media/" + m.sku;
    const image = await fetch(root + imagePath);
    assert(image.ok, imagePath);
    assert.match(image.headers.get("content-type") || "", /^image\//);
    await image.body?.cancel();
  }
  for (const p of seed.products) {
    const html = await get("/products/" + p.slug);
    assert(
      html.includes(
        'rel="canonical" href="' + root + "/products/" + p.slug + '"',
      ),
    );
    const [product, crumb] = JSON.parse(
      html.match(/type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
    );
    assert.equal(product.sku, p.sku);
    assert.equal(crumb["@type"], "BreadcrumbList");
    assert(!product.offers);
    assert(html.includes("noindex"));
    if (p.offers.length)
      assert(
        html.includes(
          (p.offers[0].priceCents / 100).toLocaleString("en-US", {
            style: "currency",
            currency: "EUR",
          }),
        ),
        p.slug,
      );
  }
  console.log(
    "HTML, prices, canonical URLs, schema, private feeds and all local media passed",
  );
  browser = await puppeteer.launch({
    headless: true,
    userDataDir: path.join(temp, "browser"),
    executablePath:
      process.env.CHROME_PATH ||
      [
        "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        "C:/Program Files/Google/Chrome/Application/chrome.exe",
        "/usr/bin/chromium",
        "/usr/bin/google-chrome",
      ].find((v) => fs.existsSync(v)),
    args: [
      "--disable-gpu",
      "--disable-crash-reporter",
      "--disable-background-networking",
    ],
  });
  page = await browser.newPage();
  watch(page);
  for (const width of [1440, 768, 360, 390]) {
    await page.setViewport({ width, height: 860 });
    for (const route of [
      "/",
      "/shop",
      "/brands/hikmicro",
      "/compare?models=RG-" + model + ",RG-" + other,
      "/series",
      "/series/hikmicro-lynx-3-0",
      pathOf("NOCPIX-ACE-H50"),
      pathOf(model),
    ]) {
      await go(route);
      try {
        await assertScreen();
      } catch (e) {
        console.error("Overflow", route, width);
        throw e;
      }
    }
  }
  await text("€989.00");
  await click(".mainshot");
  await page.waitForSelector("dialog[open]");
  await page.keyboard.press("ArrowRight");
  await click(".large .mainshot");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog", { hidden: true });
  assert(
    await page.evaluate(() =>
      document.activeElement.classList.contains("mainshot"),
    ),
  );
  await click(".summary .heart");
  await page.waitForSelector(".summary .heart[aria-pressed=true]");
  await go("/saved");
  await text("€989.00");
  await go("/compare?models=RG-NOCPIX-ACE-H50,RG-PULSAR-AXION-XQ19-COMPACT");
  await text("Price on request");
  await text("XQ19");
  await go("/compare?models=RG-" + model + ",RG-" + other);
  await text("384 × 288");
  await click(".controls .linebtn");
  await go("/");
  await input("input[name=q]", "lynx lh19");
  await page.waitForSelector(".suggest a");
  await page.keyboard.press("ArrowDown");
  await Promise.all([page.waitForNavigation(), page.keyboard.press("Enter")]);
  assert(page.url().includes(pathOf(model)));
  await page.setViewport({ width: 1440, height: 930 });
  await go("/collections/thermal-monoculars");
  for (const label of ["HIKMICRO", "HIKMICRO LYNX 3.0"]) {
    await page.evaluate((label) => {
      for (const l of document.querySelectorAll(".filters label"))
        if (l.textContent.trim().startsWith(label)) {
          l.closest("details").open = true;
          l.querySelector("input").click();
          return;
        }
      throw Error(label);
    }, label);
    await sleep(200);
  }
  await page.waitForFunction(
    () => document.querySelectorAll(".grid .card").length === 8,
  );
  const filtered = page.url();
  await nav(".card h3 a");
  assert(page.url().includes("lynx"));
  await page.goBack({ waitUntil: "load" });
  assert.equal(page.url(), filtered);
  console.log(
    "Responsive layouts, gallery, save, comparison, search and filtering passed",
  );
  await go(pathOf(model));
  await click(".summary>button.btn");
  await page.waitForSelector("dialog[open]");
  await text("€989.00");
  await go("/cart");
  await text("€989.00");
  await nav(".summarybox a.btn");
  const customer = "guest@example.invalid";
  for (const [k, v] of Object.entries({
    email: customer,
    fullName: "Demo Tester",
    street: "123 Demo St",
    city: "Example",
    zip: "10001",
  }))
    await page.type("input[name=" + k + "]", v);
  await page.select("select[name=state]", "NY");
  await page.evaluate(() =>
    document.querySelectorAll("input[name=outcome]")[1].click(),
  );
  await click("button.btn.full");
  await text("Simulated decline");
  await click(".warn button");
  await nav("button.btn.full");
  await text("Your demo order is recorded");
  const id = await page.$eval(".order strong", (e) => e.textContent);
  await go("/track");
  await page.type("[name=id]", id);
  await page.type("[name=email]", customer);
  await click("form.form .btn");
  await text("Placed");
  console.log("Product, guest cart, decline, retry and lookup passed");
  const ctx = await browser.createBrowserContext();
  page = await ctx.newPage();
  watch(page);
  await go("/admin");
  await page.type("[name=email]", email);
  await page.type("[name=password]", password);
  await nav("form.form .btn");
  await text("Store administration");
  await text("165 models");
  const result = await page.evaluate(async () =>
    Promise.all(
      ["preview", "production"].map(
        async (v) =>
          (await (await fetch("/api/store?format=" + v)).text()).split("<item>")
            .length - 1,
      ),
    ),
  );
  assert.deepEqual(result, [159, 0]);
  await input("input[name=mpn]", "LO-19A");
  await click(".admin form .btn");
  await text("Saved to the local demo.");
  assert((await get(pathOf("FLIR-M232"))).includes("LO-19A"));
  console.log(
    "Authenticated administration, persistence and feed exclusion passed",
  );
} finally {
  await browser?.close();
  await stop();
  if (
    path.dirname(temp) === process.cwd() &&
    path.basename(temp).startsWith(".runtime-browser-")
  )
    fs.rmSync(temp, {
      force: true,
      recursive: true,
      maxRetries: 5,
      retryDelay: 350,
    });
}
