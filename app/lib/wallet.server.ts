import prisma from "../db.server";

// Image credits per shop. One credit = one delivered image. Reserved when a job is created,
// refunded for any image that failed.
export async function reserveCredits(shop: string, count: number) {
  const result = await prisma.wallet.updateMany({
    where: { shop, balance: { gte: count } },
    data: { balance: { decrement: count } },
  });
  return result.count === 1;
}

export async function addCredits(shop: string, count: number) {
  await prisma.wallet.upsert({
    where: { shop },
    create: { shop, balance: count },
    update: { balance: { increment: count } },
  });
}

// Images given free on first install so a merchant can try the app before paying.
export const TRIAL_IMAGES = 3;

/** Creates the wallet with the trial credits the first time a shop opens the app.
 *  Existing wallets are left exactly as they are, so this never re-grants. */
export async function grantTrialIfNew(shop: string) {
  await prisma.wallet.upsert({
    where: { shop },
    create: { shop, balance: TRIAL_IMAGES },
    update: {},
  });
}

export async function getBalance(shop: string) {
  return (await prisma.wallet.findUnique({ where: { shop } }))?.balance ?? 0;
}
