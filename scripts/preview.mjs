import { createServer } from "node:net";
import { spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const host = "127.0.0.1";
const runtime = resolve(root, ".runtime");
const logfile = resolve(runtime, "startup.log");
const urlfile = resolve(runtime, "preview.url");
const saved = resolve(runtime, "preview-server.json");
const db = resolve(process.env.RIDGE_DB || resolve(runtime, "local.sqlite"));
const preview = resolve(root, "preview/server.js");
const bundled = existsSync(preview);
mkdirSync(runtime, { recursive: true });
function log(message) {
  const line = String(message).trimEnd();
  console.log(line);
  try {
    appendFileSync(logfile, new Date().toISOString() + " " + line + "\n");
  } catch {
    /* The terminal still shows the error. */
  }
}
const origin = (port) => "http://" + host + ":" + port;
const free = (port) =>
  new Promise((ok, reject) => {
    const srv = createServer();
    srv.once("error", (e) => {
      if (e.code === "EADDRINUSE" || e.code === "EACCES") ok(false);
      else reject(e);
    });
    srv.listen(port, host, () => srv.close(() => ok(true)));
  });
async function check(port) {
  const response = await fetch(origin(port) + "/series", {
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw Error("Series page returned HTTP " + response.status);
  const html = await response.text();
  if (
    !html.includes("Ridgeglass") ||
    !html.includes("directory-head") ||
    !html.includes("/series/")
  )
    throw Error("The updated series directory did not load.");
}
function openBrowser(port) {
  const url = origin(port);
  writeFileSync(urlfile, "[InternetShortcut]\r\nURL=" + url + "/\r\n");
  log(
    "\nRidgeglass is running at " +
      url +
      "\nProduct series  " +
      url +
      "/series\nKeep the server window open. Press Ctrl+C to stop.",
  );
  if (process.platform === "win32" && process.env.NO_OPEN !== "1") {
    const browser = spawn("explorer.exe", [url + "/"], {
      windowsHide: true,
      stdio: "ignore",
    });
    browser.on("error", () => log("Open this address in your browser: " + url));
    browser.unref();
  }
}
let child;
async function run() {
  const build = readFileSync(
    resolve(root, bundled ? "preview/.next/BUILD_ID" : ".next/BUILD_ID"),
    "utf8",
  ).trim();
  log(
    (bundled ? "Bundled" : "Source") +
      " catalog build " +
      build +
      " on Node " +
      process.version,
  );
  let last;
  try {
    last = JSON.parse(readFileSync(saved, "utf8"));
  } catch {
    /* First launch. */
  }
  if (
    last?.build === build &&
    last.db === db &&
    Number.isInteger(last.port) &&
    last.port >= 4538 &&
    last.port <= 4587
  ) {
    try {
      process.kill(last.pid, 0);
      await check(last.port);
      log("Reopening the running catalog.");
      openBrowser(last.port);
      return;
    } catch {
      /* Start a fresh server if the saved instance is gone. */
    }
  }
  let port = 4538;
  while (!(await free(port))) {
    log("Port " + port + " is in use. Trying another port.");
    if (++port > 4587)
      throw Error("No free preview port between 4538 and 4587.");
  }
  log("Starting " + origin(port) + "...");
  const env = {
    ...process.env,
    HOSTNAME: host,
    PORT: String(port),
    NODE_ENV: "production",
    SITE_ORIGIN: origin(port),
    NEXT_TELEMETRY_DISABLED: "1",
    PUBLIC_SEO: "false",
    RIDGE_DB: db,
  };
  const args = bundled
    ? [preview]
    : [
        resolve(root, "node_modules/next/dist/bin/next"),
        "start",
        "-H",
        host,
        "-p",
        String(port),
      ];
  child = spawn(process.execPath, args, {
    env,
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout.on("data", (b) => log(b.toString()));
  child.stderr.on("data", (b) => log(b.toString()));
  let problem,
    stopping = false;
  child.on("error", (e) => {
    problem = e;
  });
  child.on("exit", (code, signal) => {
    log("Preview stopped " + (signal || code));
    if (!stopping) process.exitCode = code || 1;
  });
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => {
      stopping = true;
      child.kill();
    });
  const end = Date.now() + 45000;
  let reason = "";
  while (Date.now() < end) {
    await sleep(350);
    if (stopping) return;
    if (problem) throw problem;
    if (child.exitCode !== null || child.signalCode !== null)
      throw Error(
        "The preview stopped before startup completed. See the server output above.",
      );
    try {
      await check(port);
      reason = "";
      break;
    } catch (e) {
      const msg = e.cause?.message || e.message;
      if (msg !== reason && e.cause?.code !== "ECONNREFUSED")
        log("Waiting for the series page. " + msg);
      reason = msg;
    }
  }
  if (reason) throw Error("Catalog check failed. " + reason);
  writeFileSync(saved, JSON.stringify({ build, port, pid: child.pid, db }));
  openBrowser(port);
}
run().catch((e) => {
  log("Startup failed. " + (e.stack || String(e)));
  if (child?.exitCode === null) child.kill();
  process.exitCode = 1;
});
