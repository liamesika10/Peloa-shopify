import prisma from "../db.server";
import { unauthenticated } from "../shopify.server";
import { generateProductToModel } from "./fashn.server";
import { recordImage } from "./jobs.server";
import { uploadImageToFiles } from "./shopify-files.server";
import { backgroundAsset, SIZES } from "./config";
import { buildPrompt } from "./prompt";

// Claims one queued job and generates its images. Each successful image is charged;
// each failed one is refunded. Finished images are saved straight to the merchant's
// Shopify Files, so there is no separate publish step.
// Called right after a job is created, and by a scheduler via /api/worker.
export async function processNextJob(): Promise<{ jobId?: string; done?: number; failed?: number }> {
  const next = await prisma.job.findFirst({
    where: { status: "queued" },
    orderBy: { createdAt: "asc" },
  });
  if (!next) return {};

  // Claim atomically so two workers never take the same job.
  const claimed = await prisma.job.updateMany({
    where: { id: next.id, status: "queued" },
    data: { status: "running" },
  });
  if (claimed.count === 0) return {};

  const job = next;
  let done = 0;
  let failed = 0;

  // Everything below runs inside try/finally: once a job is claimed it must always
  // be settled. An error thrown before the image loop — an expired Shopify session,
  // a product that no longer exists — would otherwise leave the job "running"
  // forever, spinning the merchant's results screen and keeping their credits.
  try {
    const { admin } = await unauthenticated.admin(job.shop);
    const productRes = await admin.graphql(
      // `#graphql` must sit on its own line: it is a GraphQL comment, so anything
      // after it on the same line is commented out and Shopify receives an empty query.
      `#graphql
        query p($id: ID!) { product(id: $id) { title featuredImage { url } } }`,
      { variables: { id: job.productId } },
    );
    const productJson = (await productRes.json()) as any;
    const garmentUrl: string | undefined = productJson.data?.product?.featuredImage?.url;
    const title: string = productJson.data?.product?.title ?? "product";

    if (!garmentUrl) {
      // Nothing to work from: the product has no image.
      console.error(`[worker] job ${job.id}: product has no image`, job.productId);
      failed = job.count;
    } else {
      const aspectRatio = SIZES.find((s) => s.id === job.size)?.id ?? "1:1";
      // Angles and backgrounds are both stored comma-separated, and the images
      // are spread evenly across each list. A shop-wide shoot uses several
      // backgrounds; an ordinary job just has one.
      const angles = job.angle.split(",").filter(Boolean);
      const backgrounds = job.background.split(",").filter(Boolean);
      const angleFor = (i: number) => angles[i % angles.length] ?? "front-full";
      const backgroundFor = (i: number) =>
        process.env.SHOPIFY_APP_URL +
        backgroundAsset(backgrounds[i % backgrounds.length] ?? backgrounds[0] ?? "");
      console.log(`[worker] job ${job.id} start`, { garmentUrl, backgrounds, count: job.count });

      for (let i = 0; i < job.count; i += 1) {
        try {
          const outUrl = await generateProductToModel({
            garmentUrl,
            backgroundUrl: backgroundFor(i),
            prompt: buildPrompt({
              shootType: job.shootType,
              style: job.style,
              angle: angleFor(i),
              model: job.model,
              notes: job.prompt || "",
              productTitle: title,
            }),
            aspectRatio,
            seed: Math.floor(Math.random() * 1_000_000),
          });

          // Images go straight into the merchant's own Shopify Files; we keep only
          // the record, so the results screen can show the batch.
          const bytes = await (await fetch(outUrl)).arrayBuffer();
          const fileId = await uploadImageToFiles(
            admin, bytes, `peloa-${job.id}-${i + 1}.jpg`, title,
          );
          await recordImage(job.id, outUrl, fileId);
          done += 1;
          // Record progress as we go so the results screen fills in live.
          await prisma.job.update({ where: { id: job.id }, data: { done } });
        } catch (error) {
          // A failed image must say why: the merchant sees "failed", and the log is
          // what separates a bad product photo from an API outage on our side.
          console.error(`[worker] image ${i + 1}/${job.count} of job ${job.id} failed:`, error);
          failed += 1;
        }
      }
    }
  } catch (error) {
    console.error(`[worker] job ${job.id} failed before generating:`, error);
    failed = job.count - done;
  } finally {
    // Charge only what succeeded: refund the reserved credits for failures.
    if (failed > 0) {
      await prisma.wallet.updateMany({
        where: { shop: job.shop },
        data: { balance: { increment: failed } },
      });
    }
    await prisma.job.update({
      where: { id: job.id },
      data: { status: done === 0 ? "failed" : "done", done },
    });
  }

  return { jobId: job.id, done, failed };
}


/**
 * Starts the queue without waiting for it. Called right after a job is created so
 * the flow works on a plain Node host with no external scheduler; `/api/worker`
 * stays available for a real scheduler in production.
 *
 * Deliberately not awaited: a batch takes minutes and the merchant's request must
 * return at once. The results screen polls for progress.
 */
let running = false;

export function kickWorker() {
  if (running) return; // one drain at a time is enough; it picks up every queued job
  running = true;

  void (async () => {
    try {
      // Drain the queue, with a guard so a persistent failure cannot spin forever.
      for (let i = 0; i < 50; i += 1) {
        const result = await processNextJob();
        if (!result.jobId) break;
      }
    } catch (error) {
      console.error("[worker] drain failed", error);
    } finally {
      running = false;
    }
  })();
}
