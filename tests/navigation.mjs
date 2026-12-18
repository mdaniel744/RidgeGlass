import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { mkdtempSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import puppeteer from "puppeteer-core";
const root = "http://127.0.0.1:4556";
const tmp = mkdtempSync(path.resolve(".runtime-browser-"));
const usePreview = process.env.NAV_PORTABLE === "1";
const server = spawn(
  process.execPath,
  usePreview
    ? ["preview/server.js"]
    : [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "4556",
      ],
  {
    stdio: "inherit",
    windowsHide: true,
    env: {
      ...process.env,
      PORT: "4556",
      HOSTNAME: "127.0.0.1",
      PUBLIC_SEO: "false",
      RIDGE_OFFLINE: "1",
      RIDGE_DB: path.join(tmp, "menu.sqlite"),
      SITE_ORIGIN: root,
    },
  },
);
let browser;
try {
  for (let i = 0; i < 80; i++) {
    await sleep(250);
    if (server.exitCode !== null) throw Error("Port 4556 unavailable");
    try {
      if ((await fetch(root + "/robots.txt")).ok) break;
    } catch {}
  }
  browser = await puppeteer.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      [
        "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        "C:/Program Files/Google/Chrome/Application/chrome.exe",
        "/usr/bin/chromium",
        "/usr/bin/google-chrome",
      ].find(existsSync),
    userDataDir: path.join(tmp, "edge"),
    args: [
      "--disable-gpu",
      "--disable-crash-reporter",
      "--disable-background-networking",
    ],
  });
  const page = await browser.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  mkdirSync("test-results", { recursive: true });
  const goto = async (where = "/") => {
    const res = await page.goto(root + where, { waitUntil: "load" });
    assert.equal(res.status(), 200);
    await page.evaluate(() => document.fonts.ready);
    await sleep(300);
  };
  const screenshot = async (name) => {
    await sleep(240);
    await page.screenshot({
      path: "test-results/" + name + ".jpg",
      quality: 89,
    });
  };
  const visible = (s, show = true) =>
    page.waitForSelector(s, show ? { visible: true } : { hidden: true });
  const click = async (sel) => {
    await visible(sel);
    await page.click(sel);
  };
  const goLink = async (sel) => {
    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      click(sel),
    ]);
    await sleep(300);
  };
  const fits = async () =>
    assert(
      await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            ".nav-bar,.nav-flyout:not([hidden]),.nav-mobile,dialog[open]",
          ),
        ].every((n) => n.scrollWidth <= n.clientWidth + 1),
      ),
    );
  const shop = "button.nav-shop",
    brands = "button.nav-brands";
  await page.setViewport({ width: 1440, height: 810 });
  await goto("/products/hikmicro-lynx-lh19-3-0");
  await screenshot("product");
  await page.hover(shop);
  await visible("#nav-categories");
  await page.hover("#nav-categories .nav-leaf");
  await sleep(250);
  await visible("#nav-categories");
  await screenshot("departments");
  await fits();
  assert.equal(
    await page.$$eval(
      "#nav-categories .nav-leaf",
      (rows) => new Set(rows.map((a) => a.href)).size,
    ),
    9,
  );
  await page.keyboard.press("Escape");
  await visible("#nav-categories", false);
  await page.focus(brands);
  await page.keyboard.press("ArrowDown");
  await visible("#nav-brands");
  await screenshot("brands");
  await fits();
  assert(
    await page.evaluate(() => document.activeElement.matches("#nav-brands a")),
  );
  await page.keyboard.press("Escape");
  await visible("#nav-brands", false);
  assert(
    await page.evaluate(() => document.activeElement.matches(".nav-brands")),
  );
  await click(shop);
  await visible("#nav-categories");
  await click(shop);
  await visible("#nav-categories", false);
  await click(brands);
  await visible("#nav-brands");
  await page.click("input[name=q]");
  await visible("#nav-brands", false);
  await click(brands);
  await click('[data-brand="HIKMICRO"]');
  await screenshot("brands-hikmicro");
  await goLink('#nav-brands a[href="/series/hikmicro-lynx-3-0"]');
  assert.equal(
    await page.$eval(".results span", (n) => n.textContent),
    "8 models",
  );
  console.log(
    "Desktop hover, click, keyboard, focus, outside dismissal and series filter passed",
  );
  for (const width of [1280, 1221, 1024, 991]) {
    await page.setViewport({ width, height: 650 });
    await click(shop);
    await visible("#nav-categories");
    await fits();
    if (width === 991) await screenshot("compact");
    await page.keyboard.press("Escape");
  }
  await goto();
  for (const width of [768, 390, 320]) {
    await page.setViewport({ width, height: 780 });
    await click('[aria-label="Menu"]');
    await visible(".nav-mobile");
    await fits();
    if (width === 390) await screenshot("mobile");
    await click(".nav-toggle button:nth-child(2)");
    await visible(".nav-mobile .nav-brand");
    assert.equal(
      await page.$eval(
        ".nav-mobile summary.nav-brand",
        (el) => getComputedStyle(el, "::after").content,
      ),
      "none",
    );
    await fits();
    if (width === 390) await screenshot("mobile-brands");
    await click(".nav-mobile summary.nav-brand");
    await visible('.nav-mobile details[open] a[href*="/series/flir-m-series"]');
    await fits();
    await click(".nav-toggle button:last-child");
    await visible(".nav-tools a[href='/series']");
    await fits();
    await page.keyboard.press("Escape");
    await visible("dialog", false);
    assert(
      await page.evaluate(
        () => document.activeElement.getAttribute("aria-label") === "Menu",
      ),
    );
  }
  await click('[aria-label="Menu"]');
  await goLink('.nav-mobile [href="/collections/thermal-binoculars"]');
  assert.equal(
    await page.$eval("h1", (n) => n.textContent),
    "Thermal binoculars",
  );
  await click('[aria-label="Menu"]');
  await page.setViewport({ width: 1280, height: 750 });
  await visible("dialog", false);
  await goto();
  await screenshot("home");
  await goto("/series");
  await screenshot("directory");
  await fits();
  assert.equal(
    await page.$$eval(
      ".directory .family-list a",
      (rows) => new Set(rows.map((a) => a.href)).size,
    ),
    55,
  );
  await page.type(".directory-head input", "oryx");
  assert.equal(
    await page.$$eval(".directory .family-list a", (rows) => rows.length),
    2,
  );
  await goto("/brands/hikmicro");
  await screenshot("brand-shelf");
  await fits();
  await goto("/products/flir-m232");
  await screenshot("flir");
  await goto("/products/nocpix-ace-h50");
  await fits();
  assert(await page.$(".summary form"));
  await goto("/shop");
  await fits();
  const links = await page.$$eval(".desktop a", (els) => [
    ...new Set(els.map((a) => a.href)),
  ]);
  for (const link of links) {
    const res = await fetch(link);
    assert.equal(res.status, 200, link);
    const html = await res.text();
    assert(!html.includes("No matching products"), link);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Tablet and phone drawer, navigation, resize and",
    links.length,
    "distinct links passed",
  );
} finally {
  await browser?.close();
  if (server.exitCode === null)
    await new Promise((resolve) => {
      server.once("exit", resolve);
      server.kill();
    });
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
