import { useEffect, useState } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData, useRevalidator } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getJob } from "../lib/jobs.server";
import { kickWorker } from "../lib/worker.server";

import { Shell, useCopy } from "../components/ui";
import { IcArrowBack, IcCheck, IcDownload, IcRefresh, IcSparkle } from "../components/icons";
import { PeloaLoader } from "../components/Loader";
import { Lightbox } from "../components/Lightbox";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const job = await getJob(session.shop, params.jobId!);
  if (!job) throw new Response("Job not found", { status: 404 });
  // Self-healing queue: if the drain died (a restart, a crash) the job would sit
  // queued forever while the merchant watches a spinner. Opening this screen
  // restarts it; kickWorker is a no-op when a drain is already running.
  if (job.status === "queued") kickWorker();

  const response = await admin.graphql(
    `#graphql
    query jobProduct($id: ID!) {
      product(id: $id) { id title featuredImage { url altText } variants(first: 1) { nodes { sku } } }
    }`,
    { variables: { id: job.productId } },
  );
  const { data } = await response.json();

  return {
    job: {
      id: job.id,
      productId: job.productId,
      status: job.status,
      count: job.count,
      done: job.done,
      shootType: job.shootType,
      background: job.background,
      model: job.model,
      style: job.style,
      angle: job.angle,
    },
    images: job.images.map((i) => ({ id: i.id, url: i.sourceUrl, saved: i.published })),
    product: {
      title: data?.product?.title ?? "",
      sku: data?.product?.variants?.nodes?.[0]?.sku ?? null,
      image: data?.product?.featuredImage ?? null,
    },
  };
};

const labelOf = (labels: Record<string, string>, id: string) => labels[id] ?? id;

export default function Results() {
  const copy = useCopy();
  const { job, images, product } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();
  const [open, setOpen] = useState<string | null>(null);
  const running = job.status === "queued" || job.status === "running";
  const pct = job.count > 0 ? Math.round((job.done / job.count) * 100) : 0;

  // While the job is in flight, pull fresh state so images appear as they land.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => revalidator.revalidate(), 4000);
    return () => clearInterval(t);
  }, [running, revalidator]);

  const meta = [
    labelOf(copy.shootTypeLabels, job.shootType),
    labelOf(copy.backgroundLabels, job.background),
    labelOf(copy.styleLabels, job.style),
    job.angle.split(",").filter(Boolean).map((a) => labelOf(copy.angleLabels, a)).join(", "),
    job.model !== "none" ? labelOf(copy.modelLabels, job.model) : null,
  ].filter(Boolean).join(" · ");

  return (
    <Shell>
      <div>
        <a className="pl-backlink" href="/app"><IcArrowBack size={16} /> {copy.backToCreate}</a>
        <h1 className="pl-h1" style={{ marginTop: 10 }}>{copy.resultsTitle}</h1>
        <p className="pl-sub">{running ? copy.queuedBody : copy.savedAutomatically}</p>
      </div>

      <section className="pl-card">
        <div className="pl-sumbar">
          {product.image && (
            <img className="pl-sumbar-img" src={product.image.url} alt={product.image.altText ?? product.title} />
          )}
          <div>
            <div className="pl-card-t">{product.title}</div>
            {product.sku && <div className="pl-pc-sku">{copy.sku}: {product.sku}</div>}
          </div>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 600 }}>
              <IcSparkle size={16} />
              {running ? `${copy.jobRunning} · ${job.done}/${job.count}` : copy.generatedN(images.length)}
            </div>
            <div className="pl-pc-sku">{meta}</div>
          </div>
          <div className="pl-sumbar-acts">
            <a className="pl-btn pl-btn-ghost" href={`/app/create?id=${encodeURIComponent(job.productId)}`}>
              <IcRefresh size={15} /> {copy.regenerate}
            </a>
          </div>
        </div>

        {running && (
          <div style={{ marginTop: 16, display: "grid", gap: 14, justifyItems: "center" }}>
            <PeloaLoader
              size={64}
              label={copy.loaderWorking}
              sub={copy.loaderWorkingSub(job.done, job.count)}
            />
            <div className="pl-meter" style={{ width: "100%" }}><span style={{ width: `${pct}%` }} /></div>
          </div>
        )}
      </section>

      {job.status === "failed" && <div className="pl-note" data-tone="warn">{copy.jobFailed}</div>}

      <div className="pl-results">
        {images.map((img) => (
          <figure className="pl-res-card" key={img.id}>
            <div className="pl-res-media">
              <button
                type="button"
                className="pl-ga-open"
                onClick={() => setOpen(img.url)}
                aria-label={product.title}
              >
                <img src={img.url} alt="" loading="lazy" />
              </button>
              <a className="pl-res-dl" href={img.url} download target="_blank" rel="noreferrer"
                 aria-label={copy.download} title={copy.download}>
                <IcDownload size={15} />
              </a>
            </div>
            {img.saved && (
              <figcaption className="pl-res-cap">
                <span className="pl-badge" data-tone="ok"><IcCheck size={12} /> {copy.savedToFiles}</span>
              </figcaption>
            )}
          </figure>
        ))}

        {/* Placeholders for images still being produced, so the grid does not jump. */}
        {running && Array.from({ length: Math.max(0, job.count - images.length) }).map((_, i) => (
          <div className="pl-res-card" key={`ph-${i}`}>
            <div className="pl-res-media pl-res-wait"><PeloaLoader size={44} /></div>
          </div>
        ))}
      </div>
      <Lightbox src={open} caption={product.title} onClose={() => setOpen(null)} />
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
