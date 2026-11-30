import { useEffect, useState } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData, useRevalidator } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getBatch } from "../lib/jobs.server";

import { Shell, useCopy } from "../components/ui";
import { Lightbox } from "../components/Lightbox";
import { PeloaLoader } from "../components/Loader";
import { IcArrowBack, IcCheck, IcDownload } from "../components/icons";

// Spelled out rather than inferred, so this file keeps typechecking on its own
// terms whatever shape the generated Prisma client happens to hand back.
type BatchImage = { id: string; sourceUrl: string; published: boolean };
type BatchJob = {
  productId: string;
  count: number;
  status: string;
  images: BatchImage[];
};

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const batch = await getBatch(session.shop, params.batchId!);
  if (!batch) throw new Response("Batch not found", { status: 404 });

  // Titles come from Shopify rather than being copied into our own tables, so a
  // product renamed after the shoot still reads correctly here.
  const jobs: BatchJob[] = batch.jobs;
  const ids: string[] = [...new Set(jobs.map((j) => j.productId))];
  const titles = new Map<string, string>();
  if (ids.length > 0) {
    const res = await admin.graphql(
      `#graphql
      query batchProducts($ids: [ID!]!) {
        nodes(ids: $ids) { ... on Product { id title featuredImage { url } } }
      }`,
      { variables: { ids } },
    );
    const { data } = (await res.json()) as any;
    for (const n of data?.nodes ?? []) if (n?.id) titles.set(n.id, n.title);
  }

  const total = jobs.reduce((n: number, j) => n + j.count, 0);
  const done = jobs.reduce((n: number, j) => n + j.images.length, 0);
  const running = jobs.some((j) => j.status === "queued" || j.status === "running");

  // Grouped by product: that is how a merchant thinks about a catalogue shoot.
  const groups = ids.map((productId) => ({
    productId,
    title: titles.get(productId) ?? "",
    expected: jobs
      .filter((j) => j.productId === productId)
      .reduce((n: number, j) => n + j.count, 0),
    images: jobs
      .filter((j) => j.productId === productId)
      .flatMap((j) => j.images.map((i) => ({ id: i.id, url: i.sourceUrl, saved: i.published }))),
  }));

  return { brief: batch.brief, total, done, running, groups };
};

export default function BatchResults() {
  const copy = useCopy();
  const { brief, total, done, running, groups } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();
  const [open, setOpen] = useState<string | null>(null);

  // While the shoot is in flight, pull fresh state so images appear as they land.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (revalidator.state === "idle") revalidator.revalidate();
    }, 4000);
    return () => clearInterval(t);
  }, [running, revalidator]);

  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <Shell>
      <a className="pl-link" href="/app/photoday"><IcArrowBack size={15} /> {copy.photoDayTitle}</a>

      <section className="pl-card">
        <div className="pl-card-t">
          {running ? copy.batchTitle : copy.batchDone}{" "}
          <span className="pl-card-s">{copy.batchProgress(done, total)}</span>
        </div>
        <p className="pl-card-s" style={{ marginTop: 4 }}>{copy.batchLead}</p>
        {brief && <p className="pl-card-s" style={{ marginTop: 6 }}>“{brief}”</p>}
        <div className="pl-meter" style={{ marginTop: 14 }} role="presentation">
          <span style={{ width: `${pct}%` }} />
        </div>
        {running && (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 18 }}>
            <PeloaLoader />
          </div>
        )}
      </section>

      {groups.map((g) => (
        <section className="pl-card" key={g.productId}>
          <div className="pl-card-t">
            {g.title}{" "}
            <span className="pl-card-s">{copy.batchProgress(g.images.length, g.expected)}</span>
          </div>
          <div className="pl-gallery" style={{ marginTop: 12 }}>
            {g.images.map((img) => (
              <figure className="pl-ga" key={img.id}>
                <button type="button" className="pl-ga-open" onClick={() => setOpen(img.url)}
                        aria-label={g.title}>
                  <img src={img.url} alt="" loading="lazy" />
                </button>
                {img.saved && (
                  <figcaption>
                    <strong><IcCheck size={12} /> {copy.savedToFiles}</strong>
                  </figcaption>
                )}
                <a className="pl-ga-dl" href={img.url} download target="_blank" rel="noreferrer"
                   aria-label={copy.download}>
                  <IcDownload size={15} />
                </a>
              </figure>
            ))}
            {/* Placeholders for what is still coming, so the grid does not jump. */}
            {Array.from({ length: Math.max(0, g.expected - g.images.length) }).map((_, i) => (
              <div className="pl-ga pl-ga-skel" key={`s${i}`} />
            ))}
          </div>
        </section>
      ))}

      <Lightbox src={open} onClose={() => setOpen(null)} />
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
