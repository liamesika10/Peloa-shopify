import { useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useActionData, useLoaderData, useNavigation, Form } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import {
  getTryOnCap, setTryOnCap, tryOnsRemaining, tryOnSpendThisMonth,
} from "../lib/tryon.server";
import { TRYONS_PER_CREDIT, TRYONS_PER_SHOPPER_PER_DAY } from "../lib/config";

import { Badge, HeroArt, Shell, useCopy, useShell } from "../components/ui";
import { PeloaSpinner } from "../components/Loader";
import { IcCheck, IcExternal, IcSparkle } from "../components/icons";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const [remaining, cap, spent] = await Promise.all([
    tryOnsRemaining(session.shop),
    getTryOnCap(session.shop),
    tryOnSpendThisMonth(session.shop),
  ]);
  return { remaining, cap, spent, shop: session.shop };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const raw = String(form.get("cap") ?? "").trim();
  // Empty means no ceiling at all, which is a deliberate choice rather than a
  // missing value, so it is stored as null rather than rejected.
  if (raw === "") {
    await setTryOnCap(session.shop, null);
    return Response.json({ saved: true });
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) return Response.json({ error: "cap" }, { status: 400 });
  await setTryOnCap(session.shop, n);
  return Response.json({ saved: true });
};

export default function TryOnPage() {
  const copy = useCopy();
  const { remaining, cap, spent } = useLoaderData<typeof loader>();
  const result = useActionData<{ saved?: boolean; error?: string }>();
  const { shopDomain } = useShell();
  const navigation = useNavigation();
  const saving = navigation.state !== "idle";
  const [value, setValue] = useState(cap === null ? "" : String(cap));

  // Deep link straight into the theme editor, where the block is switched on.
  const themeEditor = `https://${shopDomain}/admin/themes/current/editor?context=apps`;

  return (
    <Shell>
      <section className="pl-hero">
        <HeroArt />
        <div className="pl-hero-in">
          <h1>{copy.tryOnTitle}</h1>
          <p>{copy.tryOnLead}</p>
        </div>
      </section>

      <div className="pl-cols">
        <div className="pl-stack">
          <section className="pl-card">
            <div className="pl-card-t">{copy.tryOnHowTitle}</div>
            <ol className="pl-steps">
              <li>{copy.tryOnStep1}</li>
              <li>{copy.tryOnStep2}</li>
              <li>{copy.tryOnStep3}</li>
            </ol>
            <a className="pl-btn pl-btn-v" style={{ marginTop: 14 }}
               href={themeEditor} target="_blank" rel="noreferrer">
              <IcExternal size={15} /> {copy.tryOnOpenEditor}
            </a>
          </section>

          <section className="pl-card">
            <div className="pl-card-t">{copy.tryOnPrivacyTitle}</div>
            <p className="pl-card-s" style={{ marginTop: 6 }}>{copy.tryOnPrivacyBody}</p>
            <div className="pl-rows" style={{ marginTop: 10 }}>
              <div className="pl-row">
                <span className="pl-row-k"><IcCheck size={14} /> {copy.tryOnPrivacy1}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k"><IcCheck size={14} /> {copy.tryOnPrivacy2}</span>
              </div>
            </div>
          </section>
        </div>

        <aside className="pl-rail">
          <section className="pl-card">
            <div className="pl-card-t">{copy.tryOnUsageTitle}</div>
            <div className="pl-rows" style={{ marginTop: 8 }}>
              <div className="pl-row">
                <span className="pl-row-k"><IcSparkle size={15} /> {copy.balanceTryOns}</span>
                <span className="pl-row-v">{remaining}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k">{copy.tryOnSpent}</span>
                <span className="pl-row-v">{spent}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k">{copy.tryOnPerShopper}</span>
                <span className="pl-row-v">{TRYONS_PER_SHOPPER_PER_DAY}</span>
              </div>
            </div>
            <p className="pl-card-s" style={{ marginTop: 10 }}>{copy.tryOnRate(TRYONS_PER_CREDIT)}</p>
          </section>

          <section className="pl-card">
            <div className="pl-card-t">
              {copy.tryOnCapTitle}{" "}
              {cap === null ? <Badge tone="warn">{copy.tryOnCapOff}</Badge>
                            : <Badge tone="ok">{copy.tryOnCapOn(cap)}</Badge>}
            </div>
            <p className="pl-card-s" style={{ marginTop: 6 }}>{copy.tryOnCapBody}</p>
            <Form method="post" style={{ marginTop: 12 }}>
              <span className="pl-f-label">{copy.tryOnCapLabel}</span>
              <input
                className="pl-input"
                type="number"
                name="cap"
                min={0}
                value={value}
                placeholder={copy.tryOnCapPlaceholder}
                onChange={(e) => setValue(e.currentTarget.value)}
                aria-invalid={result?.error === "cap" || undefined}
              />
              <p className="pl-f-hint">{copy.tryOnCapHint}</p>
              <button type="submit" className="pl-btn pl-btn-v pl-btn-block" disabled={saving}>
                {saving ? <PeloaSpinner /> : <IcCheck size={15} />}
                {saving ? copy.contactSaving : copy.tryOnCapSave}
              </button>
              {result?.saved && (
                <p className="pl-card-s" style={{ marginTop: 8 }}>{copy.contactSaved}</p>
              )}
            </Form>
          </section>
        </aside>
      </div>
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
