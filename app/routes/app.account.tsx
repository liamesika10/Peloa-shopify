import { useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useActionData, useLoaderData, useNavigation, Form } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  contactComplete, getContact, isEmail, isPhone, saveContact, shopProfile,
} from "../lib/merchant.server";
import { tryOnsRemaining } from "../lib/tryon.server";
import { TRYONS_PER_CREDIT } from "../lib/config";
import { TRIAL_IMAGES } from "../lib/wallet.server";

import { Badge, HeroArt, Shell, useCopy, useShell } from "../components/ui";
import { PeloaSpinner } from "../components/Loader";
import { IcCheck, IcImage, IcLayers, IcPlus } from "../components/icons";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const contact = await getContact(session.shop, admin);
  const [profile, tryOns, imagesMade, jobsRun] = await Promise.all([
    shopProfile(admin),
    tryOnsRemaining(session.shop),
    prisma.jobImage.count({ where: { job: { shop: session.shop } } }),
    prisma.job.count({ where: { shop: session.shop } }),
  ]);
  return { contact, profile, tryOns, imagesMade, jobsRun, trial: TRIAL_IMAGES };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();

  // Both are required, and both are checked here rather than only in the
  // browser: the form can be posted without the page.
  if (!isEmail(email)) return Response.json({ error: "email" }, { status: 400 });
  if (!isPhone(phone)) return Response.json({ error: "phone" }, { status: 400 });

  await saveContact(session.shop, email, phone);
  return Response.json({ saved: true });
};

export default function AccountPage() {
  const copy = useCopy();
  const { contact, profile, tryOns, imagesMade, jobsRun, trial } = useLoaderData<typeof loader>();
  const result = useActionData<{ saved?: boolean; error?: string }>();
  const { credits, shopDomain } = useShell();
  const navigation = useNavigation();
  const saving = navigation.state !== "idle";

  const [email, setEmail] = useState(contact.email);
  const [phone, setPhone] = useState(contact.phone);
  const confirmed = contact.confirmed || Boolean(result?.saved);

  return (
    <Shell>
      <section className="pl-hero">
        <HeroArt />
        <div className="pl-hero-in">
          <h1>{copy.accountTitle}</h1>
          <p>{copy.accountLead}</p>
        </div>
      </section>

      <div className="pl-cols">
        <div className="pl-stack">
          {/* ---- contact ---- */}
          <section className="pl-card">
            <div className="pl-card-t">
              {copy.contactTitle}{" "}
              {confirmed
                ? <Badge tone="ok">{copy.contactConfirmed}</Badge>
                : <Badge tone="warn">{copy.contactUnconfirmed}</Badge>}
            </div>
            <p className="pl-card-s" style={{ marginTop: 6 }}>
              {confirmed ? copy.contactLeadDone : copy.contactLeadNew}
            </p>

            <Form method="post" className="pl-fields" style={{ marginTop: 16 }}>
              <div>
                <span className="pl-f-label">{copy.contactEmail}</span>
                <input
                  className="pl-input"
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.currentTarget.value)}
                  placeholder="name@example.com"
                  required
                  aria-invalid={result?.error === "email" || undefined}
                />
                {result?.error === "email" && (
                  <p className="pl-f-hint" data-tone="warn">{copy.contactEmailBad}</p>
                )}
              </div>
              <div>
                <span className="pl-f-label">{copy.contactPhone}</span>
                <input
                  className="pl-input"
                  type="tel"
                  name="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.currentTarget.value)}
                  placeholder="050-000-0000"
                  required
                  aria-invalid={result?.error === "phone" || undefined}
                />
                {result?.error === "phone" && (
                  <p className="pl-f-hint" data-tone="warn">{copy.contactPhoneBad}</p>
                )}
              </div>
              <div>
                <button type="submit" className="pl-btn pl-btn-v" disabled={saving}>
                  {saving ? <PeloaSpinner /> : <IcCheck size={15} />}
                  {saving ? copy.contactSaving : copy.contactSave}
                </button>
                {result?.saved && (
                  <span className="pl-card-s" style={{ marginInlineStart: 10 }}>{copy.contactSaved}</span>
                )}
              </div>
            </Form>
          </section>

          {/* ---- usage ---- */}
          <section className="pl-card">
            <div className="pl-card-t">{copy.usageTitle}</div>
            <div className="pl-rows" style={{ marginTop: 8 }}>
              <div className="pl-row">
                <span className="pl-row-k"><IcImage size={15} /> {copy.usageImages}</span>
                <span className="pl-row-v">{imagesMade}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k"><IcLayers size={15} /> {copy.usageShoots}</span>
                <span className="pl-row-v">{jobsRun}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k">{copy.usageTrial}</span>
                <span className="pl-row-v">{copy.trialTitle(trial)}</span>
              </div>
            </div>
          </section>
        </div>

        {/* ---- rail: shop + balance ---- */}
        <aside className="pl-rail">
          <section className="pl-card">
            <div className="pl-card-t">{copy.shopTitle}</div>
            <div className="pl-rows" style={{ marginTop: 8 }}>
              <div className="pl-row">
                <span className="pl-row-k">{copy.shopName}</span>
                <span className="pl-row-v">{profile.name || "—"}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k">{copy.shopDomain}</span>
                <span className="pl-row-v">{profile.domain || shopDomain}</span>
              </div>
              {profile.plan && (
                <div className="pl-row">
                  <span className="pl-row-k">{copy.shopPlan}</span>
                  <span className="pl-row-v">{profile.plan}</span>
                </div>
              )}
            </div>
          </section>

          <section className="pl-card">
            <div className="pl-card-t">{copy.balanceTitle}</div>
            <div className="pl-rows" style={{ marginTop: 8 }}>
              <div className="pl-row">
                <span className="pl-row-k">{copy.balanceImages}</span>
                <span className="pl-row-v">{credits}</span>
              </div>
              <div className="pl-row">
                <span className="pl-row-k">{copy.balanceTryOns}</span>
                <span className="pl-row-v">{tryOns}</span>
              </div>
            </div>
            <a className="pl-btn pl-btn-v pl-btn-block" style={{ marginTop: 14 }} href="/app/pricing">
              <IcPlus size={15} /> {copy.buyCredits}
            </a>
            <p className="pl-card-s" style={{ marginTop: 8 }}>{copy.tryOnRate(TRYONS_PER_CREDIT)}</p>
          </section>
        </aside>
      </div>
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
