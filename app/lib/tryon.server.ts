import prisma from "../db.server";
import { TRYONS_PER_CREDIT, TRYONS_PER_SHOPPER_PER_DAY } from "./config";

const today = () => new Date().toISOString().slice(0, 10);
const thisMonth = () => new Date().toISOString().slice(0, 7);

export type TryOnDenial = "no_credits" | "shopper_limit" | "shop_cap";

/** Credits the shop's try-ons have consumed this calendar month. */
export async function tryOnSpendThisMonth(shop: string) {
  const row = await prisma.tryOnSpend.findUnique({
    where: { shop_month: { shop, month: thisMonth() } },
  });
  return row?.credits ?? 0;
}

export async function getTryOnCap(shop: string) {
  const m = await prisma.merchant.findUnique({ where: { shop } });
  return m?.tryOnCap ?? null;
}

export async function setTryOnCap(shop: string, cap: number | null) {
  await prisma.merchant.upsert({
    where: { shop },
    create: { shop, tryOnCap: cap },
    update: { tryOnCap: cap },
  });
}

/**
 * Reserves one try-on for a shopper. Try-ons are cheaper than generated images,
 * so a whole credit is only taken once TRYONS_PER_CREDIT of them have run.
 *
 * Returns null when allowed, or why it was refused. The caller must call
 * `refundTryOn` if the generation then fails, so a failed attempt is free —
 * FASHN does not bill us for failures either.
 */
export async function reserveTryOn(
  shop: string,
  visitorId: string,
): Promise<TryOnDenial | null> {
  const day = today();

  const usage = await prisma.tryOnUsage.findUnique({
    where: { shop_visitorId_day: { shop, visitorId, day } },
  });
  if ((usage?.count ?? 0) >= TRYONS_PER_SHOPPER_PER_DAY) return "shopper_limit";

  const wallet = await prisma.wallet.findUnique({ where: { shop } });
  if (!wallet) return "no_credits";

  // A credit is due whenever this try-on completes a group.
  const nextUnits = wallet.tryOnUnits + 1;
  const takeCredit = nextUnits >= TRYONS_PER_CREDIT;

  // The merchant's own ceiling on what the storefront may spend this month.
  // Only checked when a credit is actually about to be taken.
  if (takeCredit) {
    const cap = await getTryOnCap(shop);
    if (cap !== null && (await tryOnSpendThisMonth(shop)) >= cap) return "shop_cap";
  }
  if (takeCredit && wallet.balance < 1) return "no_credits";
  if (!takeCredit && wallet.balance < 1) return "no_credits";

  const claimed = await prisma.wallet.updateMany({
    where: { shop, balance: { gte: takeCredit ? 1 : 0 }, tryOnUnits: wallet.tryOnUnits },
    data: takeCredit
      ? { balance: { decrement: 1 }, tryOnUnits: 0 }
      : { tryOnUnits: nextUnits },
  });
  if (claimed.count !== 1) return "no_credits"; // lost a race; ask again

  await prisma.tryOnUsage.upsert({
    where: { shop_visitorId_day: { shop, visitorId, day } },
    create: { shop, visitorId, day, count: 1 },
    update: { count: { increment: 1 } },
  });

  if (takeCredit) {
    const month = thisMonth();
    await prisma.tryOnSpend.upsert({
      where: { shop_month: { shop, month } },
      create: { shop, month, credits: 1 },
      update: { credits: { increment: 1 } },
    });
  }

  return null;
}

/** Gives back what `reserveTryOn` took, for a generation that failed. */
export async function refundTryOn(shop: string, visitorId: string) {
  const day = today();
  const wallet = await prisma.wallet.findUnique({ where: { shop } });
  if (!wallet) return;

  if (wallet.tryOnUnits === 0) {
    // The reservation had completed a group and taken a credit; undo both,
    // including the month's tally the ceiling is measured against.
    await prisma.wallet.update({
      where: { shop },
      data: { balance: { increment: 1 }, tryOnUnits: TRYONS_PER_CREDIT - 1 },
    });
    await prisma.tryOnSpend.updateMany({
      where: { shop, month: thisMonth(), credits: { gt: 0 } },
      data: { credits: { decrement: 1 } },
    });
  } else {
    await prisma.wallet.update({
      where: { shop },
      data: { tryOnUnits: { decrement: 1 } },
    });
  }

  await prisma.tryOnUsage.updateMany({
    where: { shop, visitorId, day, count: { gt: 0 } },
    data: { count: { decrement: 1 } },
  });
}

export async function tryOnsRemaining(shop: string) {
  const wallet = await prisma.wallet.findUnique({ where: { shop } });
  if (!wallet) return 0;
  return wallet.balance * TRYONS_PER_CREDIT - wallet.tryOnUnits;
}
