import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { authenticate } from "../shopify.server";
import { BILLING_IS_TEST, creditCompletedPurchases, PACK_IDS } from "../lib/billing.server";

/**
 * Where Shopify sends the merchant after they approve a charge. We ask Shopify
 * what this shop has actually paid for rather than trusting anything in the URL,
 * then credit whatever is new.
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);

  const result = await billing.check({ plans: PACK_IDS, isTest: BILLING_IS_TEST });
  const granted = await creditCompletedPurchases(
    session.shop,
    (result.oneTimePurchases ?? []) as { id: string; name: string; status: string }[],
  );

  return redirect(granted > 0 ? `/app/pricing?added=${granted}` : "/app/pricing");
};
