import prisma from "../db.server";
import { PACKS, packById } from "./config";
import { addCredits } from "./wallet.server";

export const PACK_IDS = PACKS.map((p) => p.id);

// Charges run in Shopify's test mode unless this is explicitly turned off.
// Development stores can never be charged for real either way.
export const BILLING_IS_TEST = process.env.BILLING_LIVE !== "true";

type OneTimePurchase = { id: string; name: string; status: string };

/**
 * Credits every completed charge this shop has that we have not credited yet.
 * The Purchase table is keyed by the charge's own id, so reloading the return
 * URL — or Shopify replaying it — can never grant the images twice.
 * Returns how many images were added by this call.
 */
export async function creditCompletedPurchases(
  shop: string,
  purchases: OneTimePurchase[],
): Promise<number> {
  let granted = 0;

  for (const purchase of purchases) {
    if (purchase.status !== "ACTIVE") continue;
    const pack = packById(purchase.name);
    if (!pack) continue;

    // Claim the charge first. A duplicate id throws, which means another
    // request already credited it, so we skip instead of double-granting.
    try {
      await prisma.purchase.create({
        data: { id: purchase.id, shop, plan: pack.id, images: pack.images },
      });
    } catch {
      continue;
    }

    await addCredits(shop, pack.images);
    granted += pack.images;
  }

  return granted;
}

export async function purchaseHistory(shop: string) {
  return prisma.purchase.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: 20 });
}
