import fs from "node:fs/promises";
import path from "node:path";
import media from "../../../data/media.json";
import { db } from "@/lib/db";
import type { Product } from "@/lib/model";

const sources = new Map(media.map((m) => [m.sku, m.source]));
const pending = new Map<string, Promise<Buffer | null>>();
const missed = new Map<string, number>();
export const dynamic = "force-dynamic";

async function load(sku: string, url: string) {
  const dir = path.join(process.cwd(), ".runtime", "catalog-images");
  const filename = path.join(dir, sku + ".img");
  try {
    return await fs.readFile(filename);
  } catch {}
  if ((missed.get(sku) || 0) > Date.now() || process.env.RIDGE_OFFLINE === "1")
    return null;
  try {
    if (
      !/^https:\/\/jagdsaison24\.com\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w.-]+\.(webp|png|jpg|avif|jpeg)$/i.test(
        url,
      )
    )
      return null;
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
    if (
      !response.ok ||
      !response.body ||
      Number(response.headers.get("content-length")) > 6000000
    )
      throw Error();
    const reader = response.body.getReader(),
      chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 6000000) {
        await reader.cancel();
        throw Error();
      }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks);
    if (!contentType(bytes)) throw Error();
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(filename, bytes, { flag: "wx" }).catch(() => {});
    return bytes;
  } catch {
    missed.set(sku, Date.now() + 90000);
    return null;
  }
}
function contentType(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b.subarray(1, 4).toString() === "PNG") return "image/png";
  if (b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (b.subarray(4, 12).toString() === "ftypavif") return "image/avif";
}
// A labeled category icon is preferable to showing another model's photograph.
function illustration(p: Product) {
  const dual = p.category.includes("binocular"),
    long = p.category.includes("scope");
  const icon = dual
    ? '<path d="M103 157l24-75h29l8 18h32l8-18h29l24 75M156 146h48M180 104v27"/><circle cx="134" cy="158" r="33"/><circle cx="226" cy="158" r="33"/><circle cx="134" cy="158" r="22"/><circle cx="226" cy="158" r="22"/>'
    : long
      ? '<path d="M51 103h47l25 11h99l41-25h44v77h-44l-41-25h-99l-25 11H51Z M77 103v49M99 103v49M288 89v77M165 113V92h29v21M196 127a17 17 0 1 1-34 0 17 17 0 1 1 34 0Z"/>'
      : '<path d="M103 98h102l23-12h31v83h-31l-23-12H103l-12-9H76v-40h15Z M104 98v59M229 86v83M245 86v83M91 108v40M135 98V84h22v14M167 98V84h22v14 M127 119h59M127 130h59M127 141h59"/>';
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 270"><g fill="none" stroke="#45635a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">' +
    icon +
    '</g><text x="180" y="228" text-anchor="middle" font-family="Arial,sans-serif" letter-spacing="1" font-size="11" fill="#52665e">CATEGORY ILLUSTRATION</text></svg>'
  );
}
export async function GET(
  _: Request,
  { params }: { params: Promise<{ sku: string }> },
) {
  const { sku } = await params,
    url = sources.get(sku);
  if (!url) return new Response(null, { status: 404 });
  const p = db().get<Product>("product", sku);
  if (!p || p.status !== "published")
    return new Response(null, { status: 404 });
  let task = pending.get(sku);
  if (!task) {
    task = load(sku, url).finally(() => pending.delete(sku));
    pending.set(sku, task);
  }
  const b = await task,
    type = b && contentType(b);
  return new Response(type && b ? new Uint8Array(b) : illustration(p), {
    headers: {
      "Content-Type": type || "image/svg+xml",
      "Cache-Control": type ? "private, max-age=86400" : "no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Robots-Tag": "noindex",
    },
  });
}
