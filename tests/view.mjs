import browser from "puppeteer-core";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { mkdirSync } from "node:fs";
const root = "http://127.0.0.1:4551";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "4551"],
  {
    stdio: "inherit",
    windowsHide: true,
    env: {
      ...process.env,
      SITE_ORIGIN: root,
      RIDGE_DB: ".runtime/view.sqlite",
    },
  },
);
let b;
try {
  await sleep(1600);
  console.log((await fetch(root)).status);
  b = await browser.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    userDataDir: ".runtime/edge-view",
    args: [
      "--disable-gpu",
      "--disable-background-networking",
      "--no-first-run",
      "--disable-crash-reporter",
    ],
  });
  const page = await b.newPage();
  page.on("pageerror", (e) => console.log("ERROR", e.message));
  page.on("console", (e) => {
    if (e.type() === "error") console.log("CONSOLE", e.text());
  });
  mkdirSync("test-results", { recursive: true });
  for (const [url, key, widths] of [
    ["/", "home", [1440, 390, 768, 360]],
    ["/products/hikmicro-lynx-lh19-3-0", "scope", [1440, 390]],
    ["/shop", "shop", [1440, 390]],
    [
      "/compare?models=RG-HIKMICRO-LYNX-LH19-3-0,RG-HIKMICRO-LYNX-LH25-3-0",
      "compare",
      [390],
    ],
  ]) {
    for (const width of widths) {
      await page.setViewport({ width, height: width > 1000 ? 990 : 844 });
      await page.goto(root + url, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await sleep(330);
      console.log(
        key,
        width,
        await page.evaluate(() => [
          document.title,
          document.documentElement.scrollWidth,
          document.querySelector("h1")?.innerText,
        ]),
      );
      await page.screenshot({
        path: "test-results/" + key + width + ".jpg",
        quality: 86,
      });
    }
  }
} finally {
  await b?.close();
  server.kill();
}
