import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { redirect, useLoaderData, useSearchParams, useNavigation, Form } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { PACKS, packById } from "../lib/config";
import { BILLING_IS_TEST, creditCompletedPurchases, PACK_IDS, purchaseHistory } from "../lib/billing.server";
import { tryOnsRemaining } from "../lib/tryon.server";
import { contactComplete, getContact } from "../lib/merchant.server";
import { TRYONS_PER_CREDIT } from "../lib/config";

import { PeloaSpinner } from "../components/Loader";
import { Badge, HeroArt, Shell, useCopy, useShell } from "../components/ui";
import { IcCheck, IcLayers, IcPlus } from "../components/icons";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, billing, session } = await authenticate.admin(request);

  // Credit anything paid for but not yet granted. Safe to run on every visit:
  // the purchase ledger makes it a no-op once a charge has been credited.
  try {
    const result = await billing.check({ plans: PACK_IDS, isTest: BILLING_IS_TEST });
    await creditCompletedPurchases(
      session.shop,
      (result.oneTimePurchases ?? []) as { id: string; name: string; status: string }[],
    );
  } catch {
    // A shop with no charges at all can throw here; nothing to credit.
  }

  return {
    isTest: BILLING_IS_TEST,
    contactOk: contactComplete(await getContact(session.shop, admin)),
    tryOns: await tryOnsRemaining(session.shop),
    host: new URL(request.url).searchParams.get("host") ?? "",
    history: (await purchaseHistory(session.shop)).map((p) => ({
      id: p.id,
      images: p.images,
      plan: p.plan,
      at: p.createdAt.toISOString().slice(0, 10),
    })),
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, billing, session } = await authenticate.admin(request);

  // Shopify forbids a sign-up wall on the way into an app, so the contact
  // details are collected from Shopify and confirmed here instead — at the
  // first purchase, where they are genuinely needed.
  const contact = await getContact(session.shop, admin);
  if (!contactComplete(contact)) {
    return redirect("/app/account?needContact=1");
  }

  const form = await request.formData();
  const plan = String(form.get("plan") ?? "");
  const host = String(form.get("host") ?? "");
  if (!packById(plan)) throw new Response("Unknown pack", { status: 400 });

  // Shopify sends the merchant back here after approving; that route credits
  // the wallet. Keep shop and host so the app reopens embedded.
  const returnUrl =
    `${process.env.SHOPIFY_APP_URL}/app/billing` +
    `?shop=${encodeURIComponent(session.shop)}${host ? `&host=${encodeURIComponent(host)}` : ""}`;

  // This throws a redirect to Shopify's confirmation page.
  return billing.request({ plan, isTest: BILLING_IS_TEST, returnUrl });
};

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });

export default function PricingPage() {
  const copy = useCopy();
  const { host, history, tryOns, isTest, contactOk } = useLoaderData<typeof loader>();
  const { credits } = useShell();
  const [params] = useSearchParams();
  const navigation = useNavigation();
  const added = Number(params.get("added") || 0);
  const pending = navigation.formData?.get("plan");

  const meterMax = Math.max(...PACKS.map((p) => p.images));
  const fill = Math.min(100, Math.round((credits / meterMax) * 100));

  return (
    <Shell>
      <section className="pl-hero">
        <HeroArt />
        <div className="pl-hero-in">
          <h1>{copy.pricingTitle}</h1>
          <p>{copy.pricingLead}</p>
        </div>
      </section>

      {added > 0 && (
        <div className="pl-note"><IcCheck size={15} /> {copy.purchaseAdded(added)}</div>
      )}

      <section className="pl-card">
        <div className="pl-card-t">{copy.balanceTitle}</div>
        <div className="pl-rows" style={{ marginTop: 8 }}>
          <div className="pl-row">
            <span className="pl-row-k"><IcLayers size={15} /> {copy.balanceImages}</span>
            <span className="pl-row-v">{credits.toLocaleString("he-IL")}</span>
          </div>
          <div className="pl-row">
            <span className="pl-row-k">
              {copy.balanceTryOns}
              <span className="pl-card-s"> · {copy.tryOnRate(TRYONS_PER_CREDIT)}</span>
            </span>
            <span className="pl-row-v">{tryOns.toLocaleString("he-IL")}</span>
          </div>
        </div>
        <div className="pl-meter" style={{ marginTop: 14 }} role="presentation">
          <span style={{ width: `${fill}%` }} />
        </div>
        {credits === 0 && <p className="pl-card-s" style={{ marginTop: 10 }}>{copy.balanceEmpty}</p>}
      </section>

      {!contactOk && (
        <div className="pl-note" data-tone="warn">
          <div>
            {copy.contactNeeded}
            <a className="pl-btn pl-btn-ghost pl-btn-sm" style={{ marginTop: 10 }} href="/app/account">
              {copy.goToAccount}
            </a>
          </div>
        </div>
      )}

      <section>
        <div className="pl-card-t" style={{ marginBottom: 12 }}>{copy.packsTitle}</div>
        <div className="pl-packs">
          {PACKS.map((pack) => (
            <Form method="post" key={pack.id} className="pl-pack" data-featured={pack.tag === "popular"}>
              <input type="hidden" name="plan" value={pack.id} />
              <input type="hidden" name="host" value={host} />
              {pack.tag === "popular" && <span className="pl-pack-tag"><Badge tone="violet">{copy.packPopular}</Badge></span>}
              {pack.tag === "pro" && <span className="pl-pack-tag"><Badge>{copy.packPro}</Badge></span>}
              {pack.tag === "starter" && <span className="pl-pack-tag"><Badge>{copy.packStarter}</Badge></span>}
              <div>
                <div className="pl-pack-n">{pack.images}</div>
                <div className="pl-pack-u">{copy.packImages(pack.images)}</div>
              </div>
              <div>
                <div className="pl-pack-price">{usd(pack.usd)}</div>
              </div>
              <button type="submit" className="pl-btn pl-btn-v pl-btn-block" disabled={Boolean(pending)}>
                {pending === pack.id ? <PeloaSpinner /> : <IcPlus size={15} />}
                {copy.purchaseCredits}
              </button>
            </Form>
          ))}
        </div>
      </section>

      <div className="pl-note">{isTest ? copy.billingTest : copy.billingUsd}</div>

      {history.length > 0 && (
        <section className="pl-card">
          <div className="pl-card-t">{copy.purchaseHistory}</div>
          <div className="pl-rows" style={{ marginTop: 8 }}>
            {history.map((h) => (
              <div className="pl-row" key={h.id}>
                <span className="pl-row-k">{h.at}</span>
                <span className="pl-row-v">{copy.packImages(h.images)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
