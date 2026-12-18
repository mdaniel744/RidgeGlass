import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID, createHash } from "node:crypto";
import { hash, compare } from "bcryptjs";
import { db, Problem, check, type Actor } from "@/lib/db";
import { session, assign } from "@/lib/session";
import {
  basketInfo,
  basketSchema,
  checkout,
  saveCart,
  transition,
} from "@/lib/trade";
import { name } from "@/lib/model";
import { manage, xml } from "@/lib/admin";
export async function GET(req: Request) {
  const { user } = await session();
  if (user?.role !== "admin")
    return new Response("Access denied", { status: 403 });
  const c = db().catalog(true),
    format = new URL(req.url).searchParams.get("format");
  const csv = format === "csv";
  return new Response(
    csv
      ? [
          "offer,priceCents,stock",
          ...c.products.flatMap((p) =>
            p.offers.map((o) => [o.id, o.priceCents, o.qty].join(",")),
          ),
        ].join("\r\n")
      : xml(c, format === "preview"),
    {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": csv ? "text/csv" : "application/xml",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin"),
      host = req.headers.get("host");
    check(
      (origin &&
        host &&
        ["http://127.0.0.1:", "http://localhost:"].some(
          (prefix) =>
            origin.startsWith(prefix) &&
            new URL(origin).host === host &&
            new URL(origin).origin === origin,
        )) ||
        (!!process.env.SITE_ORIGIN &&
          origin === process.env.SITE_ORIGIN &&
          new URL(origin).host === host),
      "Invalid origin.",
      403,
    );
    check(
      req.headers.get("content-type") === "application/json" &&
        Number(req.headers.get("content-length") || Infinity) < 100000,
      "Expected a small JSON request.",
      413,
    );
    const { action, data } = z
      .object({ action: name, data: z.unknown() })
      .parse(await req.json());
    const s = db(),
      prev = await session();
    let user: Actor = prev.user || { id: randomUUID() };
    s.limit("all", 300);
    if (["login", "register", "lookup", "ask", "checkout"].includes(action))
      s.limit(action, action === "checkout" ? 35 : 14);
    let id = "";
    if (action === "logout") {
      user = { id: randomUUID() };
    } else if (action === "login" || action === "register") {
      const { email, password } = z
        .object({
          email: z.email().toLowerCase().max(180),
          password: z
            .string()
            .min(10)
            .max(72)
            .refine((v) => Buffer.byteLength(v) <= 72),
        })
        .parse(data);
      s.limit("login-" + createHash("sha256").update(email).digest("hex"), 8);
      const found = s.rows<Actor & { hash: string }>(
        "SELECT * FROM customers WHERE email=?",
        email,
      )[0];
      if (action === "register") {
        check(!found && !user.email, "Use another email or sign in.");
        const pw = await hash(password, 12);
        s.run(
          "INSERT INTO customers VALUES(?,?,?,?)",
          user.id,
          email,
          pw,
          "customer",
        );
        user = { id: user.id, email, role: "customer" };
      } else {
        check(
          found && (await compare(password, found.hash)),
          "Email or password is incorrect.",
          401,
        );
        if (!user.email) {
          const b = s.basket(user.id),
            old = s.basket(found.id);
          if (b.lines.length && !old.lines.length) s.put("basket", found.id, b);
        }
        user = { id: found.id, email, role: found.role };
      }
    } else if (action === "cart")
      s.tx(() => saveCart(s, user.id, basketSchema.parse(data)));
    else if (action === "checkout") id = checkout(s, user, data).id;
    else if (action === "order") {
      const v = z
        .object({
          id: name,
          status: name,
          tracking: z.string().max(90).optional(),
        })
        .parse(data);
      transition(s, user, v.id, v.status, v.tracking);
    } else if (action === "lookup") {
      const v = z
        .object({ id: name.toUpperCase(), email: z.email().toLowerCase() })
        .parse(data);
      const order = s.orders(undefined, v.id)[0];
      check(
        order && order.email === v.email,
        "Order not found. Check both details.",
        404,
      );
      s.run("INSERT OR IGNORE INTO grants VALUES(?,?)", user.id, order.id);
      id = order.id;
    } else if (action === "ask") {
      const v = z
        .object({
          email: z.email().max(180),
          message: z.string().trim().min(5).max(2000),
          model: z.string().max(300),
        })
        .parse(data);
      const ref = randomUUID();
      s.put("inquiry", ref, {
        ...v,
        id: ref,
        created: new Date().toISOString(),
        status: "Open",
      });
    } else if (action === "admin") manage(s, user, data);
    else check(false, "Unknown request");
    if (!prev.user || ["register", "login", "logout"].includes(action))
      await assign(user.id, prev.id);
    return NextResponse.json({ ok: true, id, ...basketInfo(s, user.id) });
  } catch (e) {
    const problem =
      e instanceof Problem
        ? e
        : e instanceof z.ZodError
          ? new Problem(
              "Check " +
                e.issues[0].path.join(" ") +
                " — " +
                e.issues[0].message,
            )
          : new Problem(
              "Could not save this change. Review your details and retry.",
              400,
            );
    return NextResponse.json(
      { ok: false, error: problem.message },
      { status: problem.status },
    );
  }
}
