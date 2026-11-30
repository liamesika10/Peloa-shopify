import { useMemo, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { redirect, useFetcher, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { createBatch } from "../lib/jobs.server";
import { kickWorker } from "../lib/worker.server";
import {
  BACKGROUNDS, DEFAULT_MODEL, DEFAULT_SIZE, DEFAULT_STYLE, MAX_PROMPT_CHARS,
  MAX_TOTAL_IMAGES, MODELS, SIZES, STYLES,
} from "../lib/config";

import { PeloaSpinner } from "../components/Loader";
import { Shell, useCopy, useShell } from "../components/ui";
import { IcArrowNext, IcCheck, IcSearch } from "../components/icons";

// A shop-wide shoot is meant for a catalogue, so the ceiling is higher than a
// single job's — but still bounded, so one click cannot spend everything.
const MAX_BATCH_IMAGES = 200;
const PAGE_SIZE = 100;

type P = { id: string; title: string; image: string | null; status: string };

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const res = await admin.graphql(
    `#graphql
    query photoDayProducts($first: Int!) {
      products(first: $first, sortKey: TITLE) {
        nodes { id title status featuredImage { url } }
      }
    }`,
    { variables: { first: PAGE_SIZE } },
  );
  const { data } = await res.json();
  const products: P[] = (data?.products?.nodes ?? []).map((n: any) => ({
    id: n.id,
    title: n.title,
    image: n.featuredImage?.url ?? null,
    status: n.status,
  }));
  return { products };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const get = (k: string) => String(form.get(k) ?? "");
  const bad = (what: string): never => { throw new Response(`Bad ${what}`, { status: 400 }); };

  const productIds = get("productIds").split(",").filter(Boolean);
  const backgrounds = get("backgrounds").split(",").filter(Boolean);
  const brief = get("brief").trim();
  const productShots = Number(form.get("productShots"));
  const lifestyleShots = Number(form.get("lifestyleShots"));
  const size = get("size");
  const model = get("model");
  const style = get("style");

  if (productIds.length === 0) bad("products");
  if (backgrounds.length === 0 || !backgrounds.every((b) => BACKGROUNDS.some((x) => x.id === b)))
    bad("backgrounds");
  if (!SIZES.some((s) => s.id === size)) bad("size");
  if (!MODELS.some((m) => m.id === model)) bad("model");
  if (!STYLES.some((s) => s.id === style)) bad("style");
  if (!Number.isInteger(productShots) || productShots < 0) bad("product shots");
  if (!Number.isInteger(lifestyleShots) || lifestyleShots < 0) bad("lifestyle shots");
  if (productShots + lifestyleShots < 1) bad("shot counts");
  if (brief.length > MAX_PROMPT_CHARS) bad("brief");
  if (productIds.length * (productShots + lifestyleShots) > MAX_BATCH_IMAGES) bad("total");

  try {
    const batch = await createBatch({
      shop: session.shop, productIds, backgrounds, brief,
      productShots, lifestyleShots, size, model, style,
    });
    kickWorker();
    return redirect(`/app/batch/${batch.id}`);
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      return Response.json({ error: "insufficient_credits" }, { status: 402 });
    }
    throw error;
  }
};

export default function PhotoDay() {
  const copy = useCopy();
  const { products } = useLoaderData<typeof loader>();
  const { credits } = useShell();
  const fetcher = useFetcher<{ error?: string }>();
  const submitting = fetcher.state !== "idle";

  const [picked, setPicked] = useState<string[]>([]);
  const [backgrounds, setBackgrounds] = useState<string[]>(["soft-white"]);
  const [brief, setBrief] = useState("");
  const [productShots, setProductShots] = useState(2);
  const [lifestyleShots, setLifestyleShots] = useState(2);
  const [model, setModel] = useState(DEFAULT_MODEL === "none" ? "female-20-30" : DEFAULT_MODEL);
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? products.filter((p) => p.title.toLowerCase().includes(needle)) : products;
  }, [products, q]);

  const shootable = products.filter((p) => p.image);
  const perProduct = productShots + lifestyleShots;
  const total = picked.length * perProduct;
  const enough = credits >= total;
  const overCap = total > MAX_BATCH_IMAGES;
  const ready = picked.length > 0 && perProduct > 0 && backgrounds.length > 0 && enough && !overCap;

  const toggle = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const toggleBg = (id: string) =>
    setBackgrounds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const submit = () => {
    const d = new FormData();
    d.set("productIds", picked.join(","));
    d.set("backgrounds", backgrounds.join(","));
    d.set("brief", brief);
    d.set("productShots", String(productShots));
    d.set("lifestyleShots", String(lifestyleShots));
    d.set("size", size);
    d.set("model", model);
    d.set("style", style);
    fetcher.submit(d, { method: "post" });
  };

  return (
    <Shell>
      <section className="pl-hero">
        <div className="pl-hero-in">
          <h1>{copy.photoDayTitle}</h1>
          <p>{copy.photoDayLead}</p>
        </div>
      </section>

      <div className="pl-cols">
        <div className="pl-stack">
          {/* ---- 1. products ---- */}
          <section className="pl-card">
            <div className="pl-card-t">
              {copy.pdPickProducts}{" "}
              <span className="pl-card-s">{copy.pdPicked(picked.length)}</span>
            </div>
            <div className="pl-pd-tools">
              <div className="pl-search">
                <IcSearch size={15} />
                <input
                  value={q}
                  onChange={(e) => setQ(e.currentTarget.value)}
                  placeholder={copy.searchPlaceholder}
                  aria-label={copy.searchPlaceholder}
                />
              </div>
              <button type="button" className="pl-btn pl-btn-ghost pl-btn-sm"
                      onClick={() => setPicked(shootable.map((p) => p.id))}>
                {copy.pdSelectAll}
              </button>
              <button type="button" className="pl-btn pl-btn-ghost pl-btn-sm"
                      onClick={() => setPicked([])}>
                {copy.pdClear}
              </button>
            </div>

            <div className="pl-pd-grid">
              {shown.map((p) => {
                const on = picked.includes(p.id);
                // A product with no photo has nothing to generate from.
                const usable = Boolean(p.image);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="pl-pd-item"
                    aria-pressed={on}
                    disabled={!usable}
                    title={usable ? p.title : copy.needsSourceImage}
                    onClick={() => toggle(p.id)}
                  >
                    <span className="pl-pd-img">
                      {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span />}
                      {on && <span className="pl-swatch-check"><IcCheck size={12} /></span>}
                    </span>
                    <span className="pl-pd-name">{p.title}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ---- 2. the look, once, for all of them ---- */}
          <section className="pl-card">
            <div className="pl-card-t">{copy.pdLook}</div>
            <p className="pl-card-s" style={{ marginTop: 4 }}>{copy.pdLookHint}</p>

            <div className="pl-fields" style={{ marginTop: 14 }}>
              <div>
                <span className="pl-f-label">{copy.pdBackgrounds}</span>
                <div className="pl-swatches">
                  {BACKGROUNDS.map((b) => (
                    <button key={b.id} type="button" className="pl-swatch"
                            aria-pressed={backgrounds.includes(b.id)}
                            title={copy.backgroundLabels[b.id]}
                            onClick={() => toggleBg(b.id)}>
                      <span className="pl-swatch-img">
                        <img src={b.asset} alt="" loading="lazy" />
                        {backgrounds.includes(b.id) &&
                          <span className="pl-swatch-check"><IcCheck size={12} /></span>}
                      </span>
                      <span className="pl-swatch-label">{copy.backgroundLabels[b.id]}</span>
                    </button>
                  ))}
                </div>
                <p className="pl-f-hint">{copy.pdBackgroundsHint}</p>
              </div>

              <div className="pl-f-area">
                <span className="pl-f-label">{copy.pdBrief}</span>
                <textarea
                  rows={3}
                  maxLength={MAX_PROMPT_CHARS}
                  value={brief}
                  placeholder={copy.pdBriefPlaceholder}
                  onChange={(e) => setBrief(e.currentTarget.value)}
                  aria-label={copy.pdBrief}
                />
                <div className="pl-f-foot">
                  <span>{copy.pdBriefHint}</span>
                  <span>{brief.length}/{MAX_PROMPT_CHARS}</span>
                </div>
              </div>

              <div className="pl-pd-counts">
                <div>
                  <span className="pl-f-label">{copy.pdProductShots}</span>
                  <input className="pl-num" type="number" min={0} max={8} value={productShots}
                         aria-label={copy.pdProductShots}
                         onChange={(e) => setProductShots(clamp(e.currentTarget.value))} />
                </div>
                <div>
                  <span className="pl-f-label">{copy.pdLifestyleShots}</span>
                  <input className="pl-num" type="number" min={0} max={8} value={lifestyleShots}
                         aria-label={copy.pdLifestyleShots}
                         onChange={(e) => setLifestyleShots(clamp(e.currentTarget.value))} />
                </div>
              </div>

              {lifestyleShots > 0 && (
                <div>
                  <span className="pl-f-label">{copy.fModel}</span>
                  <div className="pl-options">
                    {MODELS.filter((m) => m.id !== "none").map((m) => (
                      <button key={m.id} type="button" className="pl-option"
                              aria-pressed={model === m.id} onClick={() => setModel(m.id)}>
                        {copy.modelLabels[m.id]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="pl-f-label">{copy.fStyle}</span>
                <div className="pl-options">
                  {STYLES.map((s) => (
                    <button key={s.id} type="button" className="pl-option"
                            aria-pressed={style === s.id} onClick={() => setStyle(s.id)}>
                      {copy.styleLabels[s.id]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="pl-f-label">{copy.fSize}</span>
                <div className="pl-options">
                  {SIZES.map((s) => (
                    <button key={s.id} type="button" className="pl-option"
                            aria-pressed={size === s.id} onClick={() => setSize(s.id)}>
                      {copy.sizeLabels[s.id]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ---- the bill, before committing ---- */}
        <aside className="pl-rail">
          <section className="pl-card">
            <div className="pl-card-t">{copy.pdSummary}</div>
            <div className="pl-rows" style={{ marginTop: 10 }}>
              <div className="pl-row">
                <span className="pl-row-k">{copy.pdRowProducts}</span>
                <span className="pl-row-v">{picked.length}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k">{copy.pdRowPerProduct}</span>
                <span className="pl-row-v">{perProduct}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k">{copy.pdRowBackgrounds}</span>
                <span className="pl-row-v">{backgrounds.length}</span>
              </div>
            </div>
            <div className="pl-sum" style={{ marginTop: 14 }}>
              <span className="pl-sum-part"><b>{picked.length}</b> {copy.pdUnitProducts(picked.length)}</span>
              <span className="pl-sum-x">×</span>
              <span className="pl-sum-part"><b>{perProduct}</b> {copy.sumImages(perProduct)}</span>
              <span className="pl-sum-eq">=</span>
              <span className="pl-sum-total"><b>{total}</b> {copy.sumImages(total)}</span>
            </div>

            {overCap && (
              <p className="pl-f-hint" data-tone="warn">{copy.pdOverCap(MAX_BATCH_IMAGES)}</p>
            )}
            {!enough && !overCap && (
              <div className="pl-note" data-tone="warn" style={{ marginTop: 12 }}>
                <div>
                  <strong>{copy.notEnoughTitle}</strong>
                  <div>{copy.notEnough(total, credits)}</div>
                  <a className="pl-btn pl-btn-ghost pl-btn-sm" style={{ marginTop: 10 }} href="/app/pricing">
                    {copy.buyCredits}
                  </a>
                </div>
              </div>
            )}

            <button type="button" className="pl-btn pl-btn-v pl-btn-lg pl-btn-block"
                    style={{ marginTop: 14 }}
                    disabled={!ready || submitting} onClick={submit}>
              {submitting ? <PeloaSpinner /> : <IcArrowNext size={17} />}
              {submitting ? copy.generating : copy.pdStart(total)}
            </button>
            <p className="pl-rail-note">{copy.savedAutomatically}</p>
          </section>
        </aside>
      </div>
    </Shell>
  );
}

const clamp = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(8, Math.max(0, Math.round(n))) : 0;
};

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
