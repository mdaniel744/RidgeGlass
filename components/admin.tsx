"use client";
import { useState } from "react";
import { type Dashboard } from "@/lib/admin";
import { type Product, type Content, dollars, slug, href } from "@/lib/model";
import { useStore } from "./store";
import { Login, OrderView } from "./orders";
import { csvRows } from "@/lib/csv";
const tabs = [
  "Catalog",
  "Inventory",
  "Compatibility",
  "Orders",
  "Inquiries",
  "Content",
  "Settings",
  "Publication",
  "History",
];
type Save = (op: string, data: unknown, reason?: string) => Promise<boolean>;
function Editor({
  p,
  save,
  fresh = false,
}: {
  p: Product;
  save: Save;
  fresh: boolean;
}) {
  const { c, busy } = useStore(),
    [error, E] = useState(""),
    [media, M] = useState(p.media);
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          v = (k: string) => String(f.get(k) || "").trim();
        try {
          const model = {
            ...p,
            ...Object.fromEntries(
              [
                "sku",
                "mpn",
                "brand",
                "model",
                "family",
                "name",
                "summary",
                "title",
                "description",
                "faq",
                "slug",
                "category",
                "status",
                "evidence",
                "verified",
                "lifecycle",
              ].map((k) => [k, v(k)]),
            ),
            kind: c.categories.find((a) => a.slug === v("category"))!.kind,
            generation: v("generation") ? +v("generation") : undefined,
            us: f.has("us"),
            payment: f.has("payment"),
            merchantEligible: f.has("merchantEligible"),
            media: media.map((m, i) => ({
              ...m,
              alt: v("alt" + i),
              sku: v("sku"),
              path: v("path" + i),
              offer: v("unit" + i) || undefined,
            })),
            ...Object.fromEntries(
              [
                "attributes",
                "documents",
                "offers",
                "includedAccessorySkus",
                "boxContents",
                "aliases",
              ].map((k) => [k, JSON.parse(v(k))]),
            ),
          };
          E("");
          await save("model", { ...model, fresh }, v("reason"));
        } catch {
          E(
            "Check the JSON fields. Arrays need square brackets and strings need double quotes.",
          );
        }
      }}
    >
      <div className="between">
        <h2>{fresh ? "New draft" : p.model}</h2>
        {!fresh && p.status === "published" && (
          <a className="link" href={href(p)}>
            View model
          </a>
        )}
      </div>
      <div className="fields">
        {(
          [
            "sku",
            "mpn",
            "brand",
            "family",
            "model",
            "generation",
            "name",
            "slug",
          ] as const
        ).map((k) => (
          <label key={k}>
            {k}
            <input
              name={k}
              required={k !== "mpn" && k !== "generation"}
              readOnly={!fresh && k === "sku"}
              defaultValue={p[k]}
            />
          </label>
        ))}
        <label>
          Category
          <select name="category" defaultValue={p.category}>
            {c.categories.map((v) => (
              <option key={v.slug} value={v.slug}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Website
          <select name="status" defaultValue={p.status}>
            {["draft", "published", "archived"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Lifecycle
          <select name="lifecycle" defaultValue={p.lifecycle}>
            <option>current</option>
            <option>discontinued</option>
          </select>
        </label>
      </div>
      <div className="row">
        {(["us", "payment", "merchantEligible"] as const).map((k, i) => (
          <label key={k}>
            <input type="checkbox" name={k} defaultChecked={p[k]} />
            {["US sales", "Demo payment", "Request feed review"][i]}
          </label>
        ))}
      </div>
      <small>
        Live checkout and external feeds remain disabled for every imported
        model.
      </small>
      {(
        [
          "summary",
          "title",
          "description",
          "faq",
          "evidence",
          "verified",
        ] as const
      ).map((k, i) => (
        <label key={k}>
          {
            [
              "Summary",
              "SEO title",
              "Meta description",
              "FAQ notes",
              "Claim evidence",
              "Verification date",
            ][i]
          }
          {k === "verified" ? (
            <input type="date" name={k} defaultValue={p[k]} />
          ) : (
            <textarea name={k} defaultValue={p[k]} />
          )}
        </label>
      ))}
      <details open>
        <summary>Offers, stock and specifications</summary>
        {(
          [
            "offers",
            "attributes",
            "boxContents",
            "includedAccessorySkus",
            "aliases",
            "documents",
          ] as const
        ).map((k) => (
          <label key={k}>
            {k} · JSON
            <textarea
              rows={k === "offers" ? 10 : 4}
              name={k}
              defaultValue={JSON.stringify(p[k], null, 2)}
            />
          </label>
        ))}
        <small>
          Prices in integer cents. Use a separate offer ID per physical used
          unit. Documents remain private until verified.
        </small>
      </details>
      <details>
        <summary>Gallery and alt text</summary>
        <p>
          Use reviewed local files from public. Paths begin with the model SKU,
          for example /RG-FLIR-M232-primary.jpg.
        </p>
        {media.map((m, i) => (
          <div className="mediaRow" key={m.path + i}>
            <label>
              Image path
              <input required name={"path" + i} defaultValue={m.path} />
            </label>
            <label>
              Alt text
              <input name={"alt" + i} required defaultValue={m.alt} />
            </label>
            <label>
              Used offer ID if applicable
              <input name={"unit" + i} defaultValue={m.offer} />
            </label>
            <div className="row">
              <button
                type="button"
                disabled={!i}
                onClick={() => {
                  const a = [...media];
                  a.splice(i, 1);
                  a.splice(i - 1, 0, m);
                  M(a);
                }}
              >
                Move up
              </button>
              <button
                type="button"
                onClick={() => M(media.filter((_, j) => i !== j))}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          className="linebtn"
          onClick={() =>
            M([
              ...media,
              {
                sku: p.sku,
                view: "additional",
                source: "Local demo",
                permission: "Private review",
                path: "",
                alt: "",
                demo: true,
              },
            ])
          }
        >
          Add local image
        </button>
      </details>
      <label>
        Reason for stock changes
        <input name="reason" />
      </label>
      {error && <p className="warn">{error}</p>}
      <button className="btn" disabled={busy}>
        Save model
      </button>
    </form>
  );
}
function PageEdit({ page, save }: { page: Content; save: Save }) {
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save("content", {
          slug: page.slug,
          ...Object.fromEntries(new FormData(e.currentTarget)),
        });
      }}
    >
      <label>
        Heading
        <input name="title" defaultValue={page.title} />
      </label>
      <label>
        Page copy
        <textarea name="body" defaultValue={page.body} rows={12} />
      </label>
      <button className="btn">Save page</button>
    </form>
  );
}
export default function Admin({ dashboard: d }: { dashboard: Dashboard }) {
  const { request, busy } = useStore(),
    { products, content, fits, settings } = d.catalog;
  const [tab, T] = useState(0),
    [sku, K] = useState(products[0].sku),
    [draft, D] = useState<Product>(),
    [note, N] = useState(""),
    [csv, R] = useState(""),
    [reason, Y] = useState(""),
    [device, U] = useState(products[0].sku),
    [part, P] = useState(
      products.find((p) => p.kind === "accessory")?.sku || "",
    ),
    [page, H] = useState(0);
  const p = products.find((a) => a.sku === sku)!,
    f = fits.find((a) => a.deviceSku === device && a.accessorySku === part);
  const save: Save = async (op, data, reason) => {
    N("");
    const r = await request("admin", { op, data, reason });
    if (r.ok) {
      N("Saved to the local demo.");
      if (op === "model") D(undefined);
      if (op === "csv") R("");
    }
    return r.ok;
  };
  function make(copy: boolean) {
    const tag = "RG-" + crypto.randomUUID().slice(0, 6).toUpperCase();
    D({
      ...p,
      demo: true,
      references: undefined,
      status: "draft",
      sku: tag,
      version: 0,
      name: copy ? p.name + " copy" : "",
      mpn: "",
      model: copy ? p.model : "",
      summary: copy ? p.summary : "",
      media: [],
      slug: slug(tag),
      includedAccessorySkus: [],
      offers: [
        {
          id: tag + "-NEW",
          qty: 0,
          condition: "new",
          warehouse: "East",
          priceCents: copy ? p.offers[0]?.priceCents || 100 : 100,
          demoWarrantyMonths: 12,
        },
      ],
      lifecycle: "current",
      attributes: copy ? p.attributes : {},
      boxContents: copy ? p.boxContents : [],
      aliases: [],
      documents: [],
      verified: "",
      evidence: "",
      faq: "",
      title: "",
      description: "",
    });
  }
  const rows = csvRows(d.catalog, csv);
  const choose = (
    kind: string,
    current: string,
    onChange: (v: string) => void,
  ) => (
    <select
      aria-label={kind || "Select product"}
      value={current}
      onChange={(e) => onChange(e.target.value)}
    >
      {products
        .filter((a) => !kind || a.kind === kind)
        .map((a) => (
          <option key={a.sku} value={a.sku}>
            {a.sku} · {a.model} · {a.status}
          </option>
        ))}
    </select>
  );
  return (
    <div className="admin">
      <Login />
      <div className="stats">
        <b>{products.length} models</b>
        <b>
          {products.reduce(
            (n, p) => n + p.offers.reduce((a, o) => a + o.qty, 0),
            0,
          )}{" "}
          units
        </b>
        <b>{d.orders.length} demo orders</b>
        <b>
          {dollars(
            d.orders
              .filter((o) => !["Cancelled", "Refunded"].includes(o.status))
              .reduce((n, o) => n + o.totals.total, 0),
          )}{" "}
          simulated
        </b>
      </div>
      <div className="pillrow">
        {tabs.map((a, i) =>
          i === 2 && !products.some((p) => p.kind === "accessory") ? null : (
            <button
              key={a}
              className={tab === i ? "on" : ""}
              onClick={() => {
                T(i);
                N("");
              }}
            >
              {a}
            </button>
          ),
        )}
      </div>
      <p role="status">{note}</p>
      {tab === 0 && (
        <>
          <div className="row">
            {choose("", sku, (k) => {
              K(k);
              D(undefined);
              N("");
            })}
            <button className="linebtn" onClick={() => make(false)}>
              New model
            </button>
            <button className="linebtn" onClick={() => make(true)}>
              Duplicate as draft
            </button>
            {draft && (
              <button onClick={() => D(undefined)}>Discard draft</button>
            )}
          </div>
          <Editor
            key={draft?.sku || p.sku + p.version}
            p={draft || p}
            fresh={!!draft}
            save={save}
          />
        </>
      )}
      {tab === 1 && (
        <>
          <h2>Stock and prices</h2>
          <a
            className="link"
            href="/api/store?format=csv"
            download="inventory.csv"
          >
            Export CSV
          </a>
          <div className="form">
            <label>
              Import preview · offer,priceCents,stock
              <input
                type="file"
                accept=".csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file && file.size < 75000) R(await file.text());
                  else N("Select a CSV below 75 KB.");
                }}
              />
            </label>
            <textarea
              aria-label="Inventory CSV"
              value={csv}
              onChange={(e) => R(e.target.value)}
            />
            {csv &&
              rows.map((r, i) => (
                <div key={i}>
                  {i + 1} · {r.id} ·{" "}
                  {r.error || dollars(r.price) + " · " + r.qty + " units"}
                </div>
              ))}
            <label>
              Reason
              <input value={reason} onChange={(e) => Y(e.target.value)} />
            </label>
            <button
              className="btn"
              disabled={
                busy ||
                !reason ||
                !csv ||
                !rows.length ||
                rows.some((r) => r.error)
              }
              onClick={() => save("csv", csv, reason)}
            >
              Apply reviewed rows
            </button>
          </div>
          {products.map((p) =>
            p.offers.map((o) => (
              <div className="spec between" key={o.id}>
                <span>
                  {o.id} · {p.model}
                </span>
                <b>
                  {dollars(o.priceCents)} · {o.qty}
                </b>
                <button
                  className="link"
                  onClick={() => {
                    K(p.sku);
                    D(undefined);
                    T(0);
                  }}
                >
                  Edit
                </button>
              </div>
            )),
          )}
        </>
      )}
      {tab === 2 && (
        <>
          <div className="row">
            {choose("device", device, U)}
            {choose("accessory", part, P)}
          </div>
          <form
            className="form"
            key={device + part + f?.basis}
            onSubmit={(e) => {
              e.preventDefault();
              save("fit", {
                deviceSku: device,
                accessorySku: part,
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
            }}
          >
            <p>Current fit · {f?.status || "Unknown"}</p>
            <label>
              Decision
              <select name="status" defaultValue={f?.status}>
                <option>compatible</option>
                <option>incompatible</option>
              </select>
            </label>
            <label>
              Evidence
              <input required name="basis" defaultValue={f?.basis} />
            </label>
            <button className="btn">Save relationship</button>
          </form>
          <h3>Related records in both directions</h3>
          {fits
            .filter((v) => v.deviceSku === device || v.accessorySku === part)
            .map((v) => (
              <button
                className="spec"
                key={v.deviceSku + v.accessorySku}
                onClick={() => {
                  U(v.deviceSku);
                  P(v.accessorySku);
                }}
              >
                {v.deviceSku} / {v.accessorySku} · {v.status} · {v.basis}
              </button>
            ))}
        </>
      )}
      {tab === 3 &&
        (d.orders.length ? (
          d.orders.map((o) => <OrderView key={o.id} o={o} admin />)
        ) : (
          <p>No demo orders yet.</p>
        ))}
      {tab === 4 &&
        (d.inquiries.length ? (
          d.inquiries.map((v) => (
            <div className="order" key={v.id}>
              <b>
                {v.email} · {v.model}
              </b>
              <p>{v.message}</p>
              <button className="linebtn" onClick={() => save("inquiry", v.id)}>
                {v.status === "Open" ? "Resolve" : "Reopen"}
              </button>
            </div>
          ))
        ) : (
          <p>No inquiries yet.</p>
        ))}
      {tab === 5 && (
        <>
          <select
            aria-label="Content page"
            value={page}
            onChange={(e) => H(+e.target.value)}
          >
            {content.map((v, i) => (
              <option key={v.slug} value={i}>
                {v.title}
              </option>
            ))}
          </select>
          <PageEdit page={content[page]} key={page} save={save} />
        </>
      )}
      {tab === 6 && (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save(
              "settings",
              Object.fromEntries(
                Object.entries(settings).map(([k, v]) => [
                  k,
                  typeof v === "number"
                    ? Number(f.get(k))
                    : k === "featured"
                      ? String(f.get(k))
                          .split(",")
                          .map((a) => a.trim())
                      : f.get(k),
                ]),
              ),
            );
          }}
        >
          {Object.entries(settings).map(([k, v]) => (
            <label key={k}>
              {k}
              {k === "featured"
                ? " · four SKUs separated by commas"
                : k === "discount"
                  ? " · cents"
                  : ""}
              <input
                name={k}
                type={typeof v === "number" ? "number" : "text"}
                defaultValue={String(v)}
              />
            </label>
          ))}
          <button className="btn">Save settings</button>
        </form>
      )}
      {tab === 7 && (
        <>
          <p>
            Private preview · reference items are excluded from production. All
            submissions and live payments are off.
          </p>
          <div className="row">
            <a className="link" href="/api/store?format=preview">
              Demo XML
            </a>
            <a className="link" href="/api/store?format=production">
              Production XML
            </a>
          </div>
          {d.issues.map((v) => (
            <p key={v.sku}>
              <b>{v.sku}</b> · {v.reasons.join(" · ")}
            </p>
          ))}
        </>
      )}
      {tab === 8 &&
        d.events.map((e, i) => (
          <p key={i}>
            {e.at} · {e.action} · {e.subject} · {e.reason}
          </p>
        ))}
    </div>
  );
}
