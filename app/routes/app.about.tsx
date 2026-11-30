import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

import { HeroArt, Shell, useCopy } from "../components/ui";
import { IcExternal } from "../components/icons";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export default function AboutPage() {
  const copy = useCopy();
  return (
    <Shell>
      <section className="pl-hero">
        <HeroArt />
        <div className="pl-hero-in">
          <h1>
            תמונת מוצר אחת.
            <br />
            <em>סט צילומים שלם.</em>
          </h1>
          <p>{copy.aboutBody1}</p>
        </div>
      </section>

      <section className="pl-card">
        <div className="pl-card-t">{copy.aboutTitle}</div>
        <div className="pl-prose" style={{ marginTop: 10 }}>
          <p>{copy.aboutBody2}</p>
          <p>{copy.aboutBody3}</p>
        </div>
        <div style={{ marginTop: 18 }}>
          <a className="pl-btn pl-btn-ghost" href={copy.aboutSiteUrl} target="_blank" rel="noreferrer">
            {copy.aboutSiteCta} <IcExternal size={14} />
          </a>
        </div>
      </section>
    </Shell>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
