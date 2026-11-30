import { useMemo, useState } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

import { Shell, useCopy } from "../components/ui";
import type { Copy } from "../lib/i18n";
import { HeroShowcase } from "../components/HeroShowcase";
import { Lightbox } from "../components/Lightbox";
import {
  IcActivity, IcBook, IcBox, IcCamera, IcChevronDown, IcDots, IcDownload, IcGrid,
  IcImage, IcList, IcMegaphone, IcSearch, IcSparkle, IcTag,
} from "../components/icons";

type Product = {
  id: string;
  title: string;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  productType: string;
  sku: string | null;
  imageCount: number;
  image: { url: string; altText: string | null } | null;
  collections: string[];
};

// One page is enough to filter instantly on the client, which keeps typing in the
// search box immediate. Catalogs past this will need a server-side query.
const PAGE_SIZE = 100;
// The gallery shows the latest batch; older work stays in the merchant's Files.
const ASSET_PAGE_SIZE = 40;

type Asset = { id: string; url: string; productTitle: string; at: string };

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);

  const response = await admin.graphql(
    `#graphql
    query studioProducts($first: Int!) {
      products(first: $first, sortKey: TITLE) {
        nodes {
          id
          title
          status
          productType
          featuredImage { url altText }
          mediaCount { count }
          variants(first: 1) { nodes { sku } }
          collections(first: 5) { nodes { title } }
        }
      }
    }`,
    { variables: { first: PAGE_SIZE } },
  );
  const { data } = await response.json();

  const products: Product[] = (data?.products?.nodes ?? []).map((n: any) => ({
    id: n.id,
    title: n.title,
    status: n.status,
    productType: n.productType || "",
    sku: n.variants?.nodes?.[0]?.sku || null,
    imageCount: n.mediaCount?.count ?? 0,
    image: n.featuredImage ?? null,
    collections: (n.collections?.nodes ?? []).map((c: any) => c.title),
  }));

  // Products with a generation job still in flight show as "in progress".
  const running = await prisma.job.findMany({
    where: { shop: session.shop, status: { in: ["queued", "running"] } },
    select: { productId: true },
  });

  // The gallery is read from Shopify Files, not from our own records: a FASHN
  // output link expires, while the merchant's copy in Files is the lasting one.
  const recent = await prisma.jobImage.findMany({
    where: { job: { shop: session.shop }, shopifyFileId: { not: null } },
    orderBy: { createdAt: "desc" },
    take: ASSET_PAGE_SIZE,
    select: { id: true, shopifyFileId: true, createdAt: true, job: { select: { productId: true } } },
  });

  let assets: Asset[] = [];
  if (recent.length > 0) {
    const fileRes = await admin.graphql(
      `#graphql
      query generatedFiles($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on MediaImage {
            id
            image { url altText }
          }
        }
      }`,
      { variables: { ids: recent.map((r) => r.shopifyFileId) } },
    );
    const fileJson = await fileRes.json();
    const urlById = new Map<string, string>();
    for (const node of fileJson?.data?.nodes ?? []) {
      if (node?.id && node?.image?.url) urlById.set(node.id, node.image.url);
    }
    const titleById = new Map(products.map((p) => [p.id, p.title]));
    assets = recent
      .map((r) => ({
        id: r.id,
        url: urlById.get(r.shopifyFileId!) ?? null,
        productTitle: titleById.get(r.job.productId) ?? "",
        at: r.createdAt.toISOString().slice(0, 10),
      }))
      // A file the merchant has since deleted in Shopify has no URL any more.
      .filter((a): a is Asset => a.url !== null);
  }

  return { products, assets, busyIds: [...new Set(running.map((j) => j.productId))] };
};

// Each shortcut preselects a shoot type, which the create screen opens on.
const quickActions = (copy: Copy) => [
  { shoot: "product", label: copy.quickProduct, icon: <IcCamera /> },
  { shoot: "lookbook", label: copy.quickLookbook, icon: <IcBook /> },
  { shoot: "lifestyle", label: copy.quickCampaign, icon: <IcMegaphone /> },
  { shoot: "model", label: copy.quickModels, icon: <IcSparkle /> },
];

type View = "grid" | "list";
type Tab = "products" | "collections" | "assets";

function statusOf(p: Product, busy: boolean, copy: Copy) {
  if (busy) return { tone: "progress", label: copy.statusInProgress };
  if (!p.image) return { tone: "none", label: copy.statusNoImages };
  return { tone: "ready", label: copy.statusReady };
}

/** Every image the merchant has generated, read back from their Shopify Files. */
function ResultsGallery({ assets, copy }: { assets: Asset[]; copy: Copy }) {
  const [open, setOpen] = useState<Asset | null>(null);

  if (assets.length === 0) {
    return (
      <div className="pl-card">
        <div className="pl-empty">
          <div className="pl-empty-t">{copy.assetsEmpty}</div>
          <div>{copy.assetsEmptyHint}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="pl-gallery">
      {assets.map((a) => (
        <figure className="pl-ga" key={a.id}>
          <button
            type="button"
            className="pl-ga-open"
            onClick={() => setOpen(a)}
            aria-label={a.productTitle}
          >
            <img src={a.url} alt={a.productTitle} loading="lazy" />
          </button>
          <figcaption>
            <strong>{a.productTitle}</strong>
            <span>{a.at}</span>
          </figcaption>
          <a className="pl-ga-dl" href={a.url} download target="_blank" rel="noreferrer"
             aria-label={copy.download}>
            <IcDownload size={15} />
          </a>
        </figure>
      ))}
      <Lightbox
        src={open?.url ?? null}
        caption={open?.productTitle}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}

/** Browse by collection: each one shows its size and a few of its products,
 *  and opens the product grid already filtered to it. */
function CollectionsView({
  products, collections, copy, onPick,
}: {
  products: Product[];
  collections: string[];
  copy: Copy;
  onPick: (collection: string) => void;
}) {
  if (collections.length === 0) {
    return (
      <div className="pl-card">
        <div className="pl-empty">
          <div className="pl-empty-t">{copy.collectionsEmpty}</div>
          <div>{copy.collectionsEmptyHint}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="pl-colls">
      {collections.map((name) => {
        const inside = products.filter((p) => p.collections.includes(name));
        return (
          <button type="button" className="pl-coll" key={name} onClick={() => onPick(name)}>
            <span className="pl-coll-art">
              {inside.slice(0, 4).map((p) =>
                p.image
                  ? <img key={p.id} src={p.image.url} alt="" loading="lazy" />
                  : <span key={p.id} className="pl-coll-blank" />,
              )}
            </span>
            <span className="pl-coll-meta">
              <strong>{name}</strong>
              <span>{copy.collectionCount(inside.length)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function Studio() {
  const copy = useCopy();
  const { products, assets, busyIds } = useLoaderData<typeof loader>();
  const busy = useMemo(() => new Set(busyIds), [busyIds]);

  const [tab, setTab] = useState<Tab>("products");
  const [view, setView] = useState<View>("grid");
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [shoot, setShoot] = useState<string>("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const collections = useMemo(
    () => [...new Set(products.flatMap((p) => p.collections))].sort(),
    [products],
  );
  const categories = useMemo(
    () => [...new Set(products.map((p) => p.productType).filter(Boolean))].sort(),
    [products],
  );

  const activeFilters = [collection, category, status].filter(Boolean).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !(p.title.toLowerCase().includes(q) || (p.sku ?? "").toLowerCase().includes(q)))
        return false;
      if (collection && !p.collections.includes(collection)) return false;
      if (category && p.productType !== category) return false;
      if (status) {
        const s = statusOf(p, busy.has(p.id), copy).tone;
        if (s !== status) return false;
      }
      return true;
    });
  }, [products, query, collection, category, status, busy, copy]);

  return (
    <Shell>
      {/* ---- welcome ---- */}
      <section className="pl-hero">
        <div className="pl-hero-text">
        <div className="pl-hero-in">
          <h1>
            {copy.welcomeA}
            <br />
            <em>{copy.welcomeB}</em>
          </h1>
          <p>{copy.welcomeLead}</p>
        </div>
        <nav className="pl-quick">
          {quickActions(copy).map((q) => (
            <button
              key={q.shoot}
              type="button"
              className="pl-quick-item"
              aria-pressed={shoot === q.shoot}
              onClick={() => setShoot(shoot === q.shoot ? "" : q.shoot)}
            >
              <span className="pl-quick-ic">{q.icon}</span>
              {q.label}
            </button>
          ))}
        </nav>
        </div>
        <HeroShowcase />
      </section>

      {/* ---- tabs ---- */}
      <div className="pl-tabs" role="tablist">
        <button role="tab" className="pl-tab" aria-selected={tab === "products"} onClick={() => setTab("products")}>
          <IcBox /> {copy.tabProducts}
        </button>
        <button role="tab" className="pl-tab" aria-selected={tab === "collections"} onClick={() => setTab("collections")}>
          <IcTag /> {copy.tabCollections}
        </button>
        <button role="tab" className="pl-tab" aria-selected={tab === "assets"} onClick={() => setTab("assets")}>
          <IcImage /> {copy.tabAssets}
        </button>
      </div>

      {tab === "assets" ? (
        <ResultsGallery assets={assets} copy={copy} />
      ) : tab === "collections" ? (
        <CollectionsView
          products={products}
          collections={collections}
          copy={copy}
          onPick={(c) => { setCollection(c); setTab("products"); }}
        />
      ) : products.length === 0 ? (
        <div className="pl-card">
          <div className="pl-empty">
            <div className="pl-empty-t">{copy.productsEmpty}</div>
            <div>{copy.productsEmptyHint}</div>
          </div>
        </div>
      ) : (
        <>
          {/* ---- filters ---- */}
          <div className="pl-filters">
            <div className="pl-search">
              <IcSearch size={16} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
              />
            </div>

            <button
              type="button"
              className="pl-filter-toggle"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <IcActivity size={15} />
              {copy.filtersWord}
              {activeFilters > 0 && <span className="pl-filter-count">{activeFilters}</span>}
            </button>

            <div className="pl-filter-group" data-open={filtersOpen}>
            <label className="pl-filter">
              <IcGrid size={15} />
              <select value={collection} onChange={(e) => setCollection(e.currentTarget.value)} aria-label={copy.allCollections}>
                <option value="">{copy.allCollections}</option>
                {collections.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <span className="pl-chev"><IcChevronDown size={15} /></span>
            </label>

            <label className="pl-filter">
              <IcTag size={15} />
              <select value={category} onChange={(e) => setCategory(e.currentTarget.value)} aria-label={copy.allCategories}>
                <option value="">{copy.allCategories}</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <span className="pl-chev"><IcChevronDown size={15} /></span>
            </label>

            <label className="pl-filter">
              <IcActivity size={15} />
              <select value={status} onChange={(e) => setStatus(e.currentTarget.value)} aria-label={copy.allStatuses}>
                <option value="">{copy.allStatuses}</option>
                <option value="ready">{copy.statusReady}</option>
                <option value="progress">{copy.statusInProgress}</option>
                <option value="none">{copy.statusNoImages}</option>
              </select>
              <span className="pl-chev"><IcChevronDown size={15} /></span>
            </label>
            </div>

            <div className="pl-viewtog">
              <button aria-pressed={view === "grid"} onClick={() => setView("grid")} title={copy.viewGrid} aria-label={copy.viewGrid}>
                <IcGrid />
              </button>
              <button aria-pressed={view === "list"} onClick={() => setView("list")} title={copy.viewList} aria-label={copy.viewList}>
                <IcList />
              </button>
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="pl-card">
              <div className="pl-empty">
                <div className="pl-empty-t">{copy.noMatches}</div>
                <div>{copy.noMatchesHint}</div>
              </div>
            </div>
          ) : (
            <div className="pl-grid" data-view={view}>
              {shown.map((p) => {
                const s = statusOf(p, busy.has(p.id), copy);
                const disabled = !p.image;
                return (
                  <article className="pl-pc" key={p.id}>
                    <div className="pl-pc-head">
                      <span className="pl-stat" data-tone={s.tone}>{s.label}</span>
                      <button className="pl-pc-menu" aria-label="עוד" type="button"><IcDots /></button>
                    </div>
                    <div className="pl-pc-media">
                      {p.image
                        ? <img src={p.image.url} alt={p.image.altText ?? p.title} loading="lazy" />
                        : <span>{copy.statusNoImages}</span>}
                    </div>
                    <div className="pl-pc-body">
                      <h2 className="pl-pc-title" title={p.title}>{p.title}</h2>
                      {p.sku && <div className="pl-pc-sku">{copy.sku}: {p.sku}</div>}
                      <div className="pl-pc-imgs"><IcImage size={14} /> {copy.imagesCount(p.imageCount)}</div>
                    </div>
                    <div className="pl-pc-foot">
                      <a
                        className={`pl-btn pl-btn-block ${disabled ? "pl-btn-vsoft" : s.tone === "ready" ? "pl-btn-v" : "pl-btn-vsoft"}`}
                        href={`/app/create?id=${encodeURIComponent(p.id)}${shoot ? `&shoot=${shoot}` : ""}`}
                        aria-disabled={disabled}
                        title={disabled ? copy.needsSourceImage : undefined}
                        onClick={(e) => { if (disabled) e.preventDefault(); }}
                      >
                        <IcSparkle size={15} /> {copy.createImages}
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
