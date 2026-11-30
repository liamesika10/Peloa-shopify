import prisma from "../db.server";
import { reserveCredits } from "./wallet.server";

export type NewJob = {
  shop: string;
  productId: string;
  shootType: string;
  background: string;
  model: string;
  style: string;
  angle: string;
  size: string;
  count: number;
  prompt: string;
};

// Reserves credits first, then stores only job metadata. Each delivered image is
// recorded so the merchant can review the batch and choose what to publish; the file
// itself lands in Shopify Files on publish. Failed images are refunded by the worker.
export async function createJob(input: NewJob) {
  const reserved = await reserveCredits(input.shop, input.count);
  if (!reserved) throw new Error("INSUFFICIENT_CREDITS");
  return prisma.job.create({ data: { ...input, status: "queued" } });
}

export type NewBatch = {
  shop: string;
  productIds: string[];
  backgrounds: string[];
  /** The brief the merchant wrote once, applied to every product. */
  brief: string;
  productShots: number;
  lifestyleShots: number;
  size: string;
  model: string;
  style: string;
};

/**
 * A shop-wide shoot. Credits for the whole thing are reserved once, up front:
 * taking them per product would let a batch stop halfway and leave the merchant
 * with a part-finished catalogue and no clear idea what they paid for.
 */
export async function createBatch(input: NewBatch) {
  const perProduct = input.productShots + input.lifestyleShots;
  const total = input.productIds.length * perProduct;
  if (total < 1) throw new Error("EMPTY_BATCH");

  const reserved = await reserveCredits(input.shop, total);
  if (!reserved) throw new Error("INSUFFICIENT_CREDITS");

  const batch = await prisma.batch.create({
    data: {
      shop: input.shop,
      brief: input.brief,
      backgrounds: input.backgrounds.join(","),
      perProduct,
      productCount: input.productIds.length,
    },
  });

  // One job per product per shoot type. The worker already knows how to spread
  // images across the background list, so nothing special is needed there.
  const common = {
    shop: input.shop,
    batchId: batch.id,
    background: input.backgrounds.join(","),
    size: input.size,
    style: input.style,
    angle: "front-full",
    prompt: input.brief,
    status: "queued",
  };
  const rows = input.productIds.flatMap((productId) => [
    ...(input.productShots > 0
      ? [{ ...common, productId, shootType: "product", model: "none", count: input.productShots }]
      : []),
    ...(input.lifestyleShots > 0
      ? [{ ...common, productId, shootType: "lifestyle", model: input.model, count: input.lifestyleShots }]
      : []),
  ]);
  await prisma.job.createMany({ data: rows });

  return batch;
}

export async function getBatch(shop: string, batchId: string) {
  return prisma.batch.findFirst({
    where: { id: batchId, shop },
    include: {
      jobs: {
        orderBy: { createdAt: "asc" },
        include: { images: { orderBy: { createdAt: "asc" } } },
      },
    },
  });
}

export async function getJob(shop: string, jobId: string) {
  return prisma.job.findFirst({
    where: { id: jobId, shop },
    include: { images: { orderBy: { createdAt: "asc" } } },
  });
}

export async function recordImage(jobId: string, sourceUrl: string, shopifyFileId?: string) {
  return prisma.jobImage.create({
    data: { jobId, sourceUrl, shopifyFileId, published: Boolean(shopifyFileId) },
  });
}

export async function markPublished(imageId: string, shopifyFileId: string) {
  return prisma.jobImage.update({
    where: { id: imageId },
    data: { published: true, shopifyFileId },
  });
}
