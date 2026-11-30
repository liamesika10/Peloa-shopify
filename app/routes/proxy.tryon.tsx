import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { generateTryOn } from "../lib/fashn.server";
import { refundTryOn, reserveTryOn, tryOnsRemaining } from "../lib/tryon.server";
import { MAX_SHOPPER_PHOTO_BYTES } from "../lib/config";

/**
 * Shopper-facing try-on, reached from the storefront through Shopify's app proxy
 * at /apps/peloa/tryon. Shopify signs the request; authenticate.public.appProxy
 * rejects anything unsigned, so this cannot be called directly.
 *
 * The shopper's photo is never written to disk or to the database. It is passed
 * straight through to the generator in memory and then dropped — there is no
 * copy to delete later.
 */

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

/** GET tells the storefront whether the button should offer a try-on at all. */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.public.appProxy(request);
  if (!session) return json({ available: false }, 200);
  return json({ available: (await tryOnsRemaining(session.shop)) > 0 });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.public.appProxy(request);
  if (!session || !admin) return json({ error: "unavailable" }, 503);
  if (request.method !== "POST") return json({ error: "method" }, 405);

  let body: {
    productId?: string;
    photo?: string;
    visitorId?: string;
    consent?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  // The shopper must have ticked the consent box. Without it we do not process
  // a photo of a person at all.
  if (body.consent !== true) return json({ error: "consent_required" }, 400);

  const visitorId = String(body.visitorId ?? "").slice(0, 64);
  if (!visitorId) return json({ error: "bad_request" }, 400);

  const photo = String(body.photo ?? "");
  if (!photo.startsWith("data:image/")) return json({ error: "bad_photo" }, 400);
  // Rough decoded size from the base64 payload.
  if (photo.length * 0.75 > MAX_SHOPPER_PHOTO_BYTES) return json({ error: "photo_too_large" }, 413);

  const productId = String(body.productId ?? "");
  if (!productId.startsWith("gid://shopify/Product/")) return json({ error: "bad_request" }, 400);

  // The garment comes from the merchant's own catalogue, not from the request.
  const productRes = await admin.graphql(
    // `#graphql` must sit on its own line — see the note in worker.server.ts.
    `#graphql
      query tryOnProduct($id: ID!) { product(id: $id) { featuredImage { url } } }`,
    { variables: { id: productId } },
  );
  const productJson = (await productRes.json()) as any;
  const productUrl: string | undefined = productJson.data?.product?.featuredImage?.url;
  if (!productUrl) return json({ error: "no_product_image" }, 422);

  const denied = await reserveTryOn(session.shop, visitorId);
  if (denied) return json({ error: denied }, 429);

  try {
    const imageUrl = await generateTryOn({ productUrl, personUrl: photo });
    return json({ imageUrl });
  } catch {
    // A failed generation costs the merchant nothing, as FASHN does not bill us.
    await refundTryOn(session.shop, visitorId);
    return json({ error: "generation_failed" }, 502);
  }
};
