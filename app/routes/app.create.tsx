import { useMemo, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { redirect, useFetcher, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { createJob } from "../lib/jobs.server";
import { kickWorker } from "../lib/worker.server";
import {
  BACKGROUNDS, CAMERA_ANGLES, DEFAULT_ANGLES, DEFAULT_BACKGROUND,
  DEFAULT_MODEL, DEFAULT_SHOOT_TYPE, DEFAULT_SIZE, DEFAULT_STYLE,
  IMAGES_PER_ANGLE_PRESETS, MAX_PER_ANGLE, MAX_PROMPT_CHARS, MAX_TOTAL_IMAGES,
  MIN_PER_ANGLE, MODELS, SHOOT_TYPES, SIZES, STYLES,
} from "../lib/config";

import { PeloaSpinner } from "../components/Loader";
import { Shell, useCopy, useShell } from "../components/ui";
import {
  AngleSelector, BackgroundPicker, GenerationSummary, ModelSelector,
  RatioSelector, StickyActionBar, StylePicker,
} from "../components/pickers";
import type { Copy } from "../lib/i18n";
import {
  IcArrowNext, IcCheck, IcChevronDown, IcExpand, IcHeart, IcImage, IcSwap,
} from "../components/icons";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) throw new Response("Missing product", { status: 400 });
  // A shortcut on the dashboard can preselect the shoot type.
  const wanted = url.searchParams.get("shoot");
  const initialShoot = SHOOT_TYPES.some((t) => t.id === wanted) ? wanted! : DEFAULT_SHOOT_TYPE;

  const response = await admin.graphql(
    `#graphql
    query productForImages($id: ID!) {
      product(id: $id) {
        id
        title
        featuredImage { url altText }
        variants(first: 1) { nodes { sku price } }
      }
    }`,
    { variables: { id } },
  );
  const { data } = await response.json();
  if (!data?.product) throw new Response("Product not found", { status: 404 });

  const v = data.product.variants?.nodes?.[0];
  return {
    initialShoot,
    product: {
      id: data.product.id,
      title: data.product.title,
      image: data.product.featuredImage ?? null,
      sku: v?.sku || null,
      price: v?.price || null,
    },
  };
};

const ids = (list: readonly { id: string }[]) => list.map((x) => x.id) as string[];

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const get = (k: string) => String(form.get(k) ?? "");

  // Every value is checked against the config: the form is the only writer of a
  // job, so an unknown id must never reach the generator.
  const reject = (what: string): never => {
    throw new Response(`Bad ${what}`, { status: 400 });
  };

  const productId = get("productId");
  const shootType = get("shootType");
  const background = get("background");
  const model = get("model");
  const style = get("style");
  const angle = get("angle");
  const size = get("size");
  const count = Number(form.get("count"));
  const prompt = get("prompt").trim();

  if (!productId) reject("product");
  if (!ids(SHOOT_TYPES).includes(shootType)) reject("shoot type");
  if (!ids(BACKGROUNDS).includes(background)) reject("background");
  if (!ids(MODELS).includes(model)) reject("model");
  if (!ids(STYLES).includes(style)) reject("style");
  const angleList = angle.split(",").filter(Boolean);
  if (angleList.length === 0 || !angleList.every((a) => ids(CAMERA_ANGLES).includes(a)))
    reject("angle");
  if (!ids(SIZES).includes(size)) reject("size");
  if (!Number.isInteger(count) || count < 1 || count > MAX_TOTAL_IMAGES) reject("count");
  if (prompt.length > MAX_PROMPT_CHARS) reject("prompt length");

  try {
    const job = await createJob({
      shop: session.shop, productId, shootType, background,
      model, style, angle, size, count, prompt,
    });
    kickWorker(); // start generating straight away, without blocking this response
    return redirect(`/app/results/${job.id}`);
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      return Response.json({ error: "insufficient_credits" }, { status: 402 });
    }
    throw error;
  }
};


function Stepper({ current, copy }: { current: number; copy: Copy }) {
  // Three steps, not five: the shoot type is part of customising, and there is
  // no publish step — finished images go straight to the merchant's Files.
  const STEPS = [copy.stepProduct, copy.stepCustomize, copy.stepGenerate];
  return (
    <div className="pl-stepper">
      {STEPS.map((label, i) => (
        <div
          className="pl-sp"
          key={label}
          data-state={i === current ? "active" : i < current ? "done" : "todo"}
        >
          <div className="pl-sp-btn">
            <span className="pl-sp-dot">{i < current ? <IcCheck size={14} /> : i + 1}</span>
            <span className="pl-sp-label">{label}</span>
          </div>
          <span className="pl-sp-line" />
        </div>
      ))}
    </div>
  );
}

export default function CreateImages() {
  const copy = useCopy();
  const { product, initialShoot } = useLoaderData<typeof loader>();
  const { credits } = useShell();
  const fetcher = useFetcher<{ error?: string }>();

  const [shootType, setShootType] = useState<string>(initialShoot);
  const [background, setBackground] = useState<string>(DEFAULT_BACKGROUND);
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [style, setStyle] = useState<string>(DEFAULT_STYLE);
  const [angles, setAngles] = useState<string[]>(DEFAULT_ANGLES);
  const [perAngle, setPerAngle] = useState<number>(1);
  const [size, setSize] = useState<string>(DEFAULT_SIZE);
  const [prompt, setPrompt] = useState("");
  const [suggestion, setSuggestion] = useState(-1);

  const shoot = SHOOT_TYPES.find((s) => s.id === shootType) ?? SHOOT_TYPES[0];
  const bg = BACKGROUNDS.find((b) => b.id === background) ?? BACKGROUNDS[0];
  const submitting = fetcher.state !== "idle";
  // Every angle produces its own set, so the total follows from the two choices.
  const count = Math.min(angles.length * perAngle, MAX_TOTAL_IMAGES);
  const enough = credits >= count;
  const anglesOk = angles.length > 0;

  // Style references for the chosen shoot type. These are examples of the look,
  // not a prediction of this product's output — the copy below says so.
  const samples = useMemo(
    () => [shoot.thumb, "/shoots/sugg-1.jpg", "/shoots/sugg-2.jpg", bg.asset],
    [shoot.thumb, bg.asset],
  );
  // Default to the merchant's own product photo. A style sample only takes over
  // once they pick one, so the rail never implies an unrelated image is theirs.
  const showingSample = suggestion >= 0;
  const preview = showingSample
    ? samples[Math.min(suggestion, samples.length - 1)]
    : product.image?.url ?? samples[0];

  const submit = () => {
    const d = new FormData();
    d.set("productId", product.id);
    d.set("shootType", shootType);
    d.set("background", background);
    d.set("model", model);
    d.set("style", style);
    d.set("angle", angles.join(","));
    d.set("size", size);
    d.set("count", String(count));
    d.set("prompt", prompt);
    fetcher.submit(d, { method: "post" });
  };

  return (
    <Shell>
      <Stepper current={submitting ? 2 : 1} copy={copy} />

      <div className="pl-cols">
        {/* ---------------- left ---------------- */}
        <div className="pl-stack">
          <section className="pl-card">
            <div className="pl-cols" style={{ gridTemplateColumns: "1fr", gap: 20 }}>
              <div>
                <div className="pl-card-t" style={{ marginBottom: 12 }}>{copy.selectedProduct}</div>
                <div className="pl-selprod">
                  {product.image
                    ? <img className="pl-selprod-img" src={product.image.url} alt={product.image.altText ?? product.title} />
                    : <span className="pl-selprod-img" />}
                  <div className="pl-selprod-meta">
                    <strong>{product.title}</strong>
                    {product.sku && <span className="pl-pc-sku">{copy.sku}: {product.sku}</span>}
                    {product.price && <span className="pl-pc-sku">{product.price} ₪</span>}
                    <a className="pl-link" href="/app"><IcSwap size={14} /> {copy.changeProduct}</a>
                  </div>
                </div>
              </div>

              <div>
                <div className="pl-card-t" style={{ marginBottom: 12 }}>{copy.chooseShoot}</div>
                <div className="pl-shoots">
                  {SHOOT_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="pl-shoot"
                      aria-pressed={shootType === t.id}
                      onClick={() => {
                        setShootType(t.id);
                        setSuggestion(-1);
                        if (!t.needsModel) setModel("none");
                        else if (model === "none") setModel("female-20-30");
                      }}
                    >
                      <span className="pl-shoot-top">
                        <span className="pl-shoot-name">{copy.shootTypeLabels[t.id]}</span>
                        {shootType === t.id && (
                          <span className="pl-shoot-check"><IcCheck size={12} /></span>
                        )}
                      </span>
                      <span className="pl-shoot-hint">{copy.shootTypeHints[t.id]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="pl-card">
            <div className="pl-card-t" style={{ marginBottom: 14 }}>{copy.customize}</div>
            <div className="pl-cols" style={{ gridTemplateColumns: "1fr", gap: 22 }}>
              <div className="pl-fields">
                <BackgroundPicker value={background} onChange={setBackground} copy={copy} />
                <ModelSelector value={model} onChange={setModel} copy={copy} />
                {shoot.needsModel && model === "none" && (
                  <div className="pl-note" data-tone="warn">{copy.modelNeeded}</div>
                )}
                <StylePicker value={style} onChange={setStyle} copy={copy} />
                <AngleSelector value={angles} onChange={setAngles} copy={copy} />

                <div>
                  <span className="pl-f-label">{copy.perAngle}</span>
                  <div className="pl-countrow">
                    <div className="pl-seg">
                      {IMAGES_PER_ANGLE_PRESETS.map((n) => (
                        <button key={n} type="button" aria-pressed={perAngle === n} onClick={() => setPerAngle(n)}>
                          {n}
                        </button>
                      ))}
                    </div>
                    {/* The presets cover the common counts; the field is for any
                        other number, so it is labelled rather than left to look
                        like a fourth preset. */}
                    <span className="pl-countrow-or">{copy.orEnter}</span>
                    <input
                      className="pl-num"
                      type="number"
                      min={MIN_PER_ANGLE}
                      max={MAX_PER_ANGLE}
                      value={perAngle}
                      onChange={(e) => {
                        const n = Number(e.currentTarget.value);
                        setPerAngle(Number.isFinite(n) ? Math.min(MAX_PER_ANGLE, Math.max(MIN_PER_ANGLE, Math.round(n))) : MIN_PER_ANGLE);
                      }}
                      aria-label={copy.perAngle}
                    />
                  </div>
                  {angles.length * perAngle > MAX_TOTAL_IMAGES && (
                    <p className="pl-f-hint" data-tone="warn">{copy.tooManyImages(MAX_TOTAL_IMAGES)}</p>
                  )}
                </div>

                <RatioSelector value={size} onChange={setSize} copy={copy} />
                <div className="pl-f-area">
                  <span className="pl-f-label">{copy.fNotes}</span>
                  <textarea
                    rows={2}
                    maxLength={MAX_PROMPT_CHARS}
                    value={prompt}
                    placeholder={copy.notesPlaceholder}
                    onChange={(e) => setPrompt(e.currentTarget.value)}
                    aria-label={copy.fNotes}
                  />
                  <div className="pl-f-foot">
                    <span>{copy.notesOptional}</span>
                    <span>{prompt.length}/{MAX_PROMPT_CHARS}</span>
                  </div>
                </div>

                <GenerationSummary
                  angles={angles.length} perAngle={perAngle} total={count} copy={copy}
                />
              </div>

              <div>
                <span className="pl-f-label">{copy.suggestions}</span>
                <div className="pl-tiles">
                  {samples.map((src, i) => (
                    <button key={src + i} type="button" className="pl-tile"
                      aria-pressed={suggestion === i} onClick={() => setSuggestion(i)}>
                      <span className="pl-tile-img">
                        <img src={src} alt="" loading="lazy" />
                        {suggestion === i && <span className="pl-tile-check"><IcCheck size={13} /></span>}
                      </span>
                    </button>
                  ))}
                </div>

              </div>
            </div>
          </section>
        </div>

        {/* ---------------- right rail ---------------- */}
        <aside className="pl-rail">
          <div className="pl-preview">
            <img src={preview} alt={showingSample ? copy.previewSample : product.title} />
            <div className="pl-preview-tools">
              <button type="button" aria-label={copy.previewSample}><IcHeart size={15} /></button>
              <button type="button" aria-label={copy.previewSample}><IcExpand size={15} /></button>
            </div>
          </div>
          <p className="pl-rail-note">{showingSample ? copy.previewIsSample : copy.previewIsProduct}</p>

          {!enough && (
            <div className="pl-note" data-tone="warn">
              <div>
                <strong>{copy.notEnoughTitle}</strong>
                <div>{copy.notEnough(count, credits)}</div>
                <a className="pl-btn pl-btn-ghost pl-btn-sm" style={{ marginTop: 10 }} href="/app/pricing">
                  {copy.buyCredits}
                </a>
              </div>
            </div>
          )}

          <button
            type="button"
            className="pl-btn pl-btn-v pl-btn-lg pl-btn-block"
            disabled={!enough || !anglesOk || submitting}
            onClick={submit}
          >
            {submitting ? <PeloaSpinner /> : <IcArrowNext size={17} />}
            {submitting ? copy.generating : copy.generateN(count)}
          </button>
          <p className="pl-rail-note">{copy.willGenerate(count)}</p>
          <p className="pl-rail-note">{copy.savedAutomatically}</p>
        </aside>
      </div>

      {/* Phone only: the action follows the merchant down a long form. */}
      <StickyActionBar
        total={count}
        disabled={!enough || !anglesOk || submitting}
        submitting={submitting}
        onGenerate={submit}
        copy={copy}
      />
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
