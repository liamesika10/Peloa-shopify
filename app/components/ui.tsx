import type { ReactNode } from "react";
import { Form, useLocation, useRouteLoaderData } from "react-router";
import { getCopy, type Copy, type Locale } from "../lib/i18n";
import { IcExternal, IcLayers, IcPlus } from "./icons";

/** Data the /app layout loader publishes to every child route. */
export type AppShellData = {
  apiKey: string;
  shopName: string;
  shopDomain: string;
  credits: number;
  locale: Locale;
};

export function useShell(): AppShellData {
  const data = useRouteLoaderData("routes/app") as AppShellData | undefined;
  return data ?? { apiKey: "", shopName: "", shopDomain: "", credits: 0, locale: "en" };
}

/** The dictionary for the merchant's admin language. */
export function useCopy(): Copy {
  return getCopy(useShell().locale);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "PL";
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

/** Fixed language switch. The choice is stored in a cookie, so it sticks. */
function LocaleSwitch() {
  const { locale } = useShell();
  const copy = useCopy();
  const { pathname, search } = useLocation();
  return (
    <Form method="post" action="/app/locale" className="pl-lang" aria-label={copy.langSwitch}>
      <input type="hidden" name="returnTo" value={`${pathname}${search}`} />
      <button type="submit" name="locale" value="he" aria-pressed={locale === "he"} lang="he">
        {copy.langHe}
      </button>
      <button type="submit" name="locale" value="en" aria-pressed={locale === "en"} lang="en">
        {copy.langEn}
      </button>
    </Form>
  );
}

export function TopBar() {
  const { shopName, shopDomain, credits } = useShell();
  const copy = useCopy();
  const label = shopName || shopDomain.replace(".myshopify.com", "");
  return (
    <header className="pl-top">
      <a className="pl-top-logo" href="/app" aria-label="PELOA">
        <img src="/brand/peloa-logo.png" alt="PELOA" />
      </a>
      <span className="pl-top-sep" aria-hidden="true" />
      <a
        className="pl-top-store"
        href={`https://${shopDomain}/admin`}
        target="_blank"
        rel="noreferrer"
        title={shopDomain}
      >
        <span>{label}</span>
        <IcExternal size={14} />
      </a>

      <span className="pl-top-spacer" />

      <div className="pl-top-actions">
        {/* Merchants buy packs of images, so the balance is shown as images,
            with a compact + that leads to the purchase page. */}
        <span className="pl-wallet">
          <a className="pl-wallet-n" href="/app/pricing" title={copy.imagesLeft}>
            <IcLayers size={16} />
            <b>{credits.toLocaleString("he-IL")}</b>
            <span className="pl-wallet-u">{copy.imagesLeft}</span>
          </a>
          <a className="pl-wallet-add" href="/app/pricing" aria-label={copy.addImages} title={copy.addImages}>
            <IcPlus size={16} />
          </a>
        </span>
        <LocaleSwitch />
        <span className="pl-avatar" title={label}>{initials(label)}</span>
      </div>
    </header>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="pl">
      <TopBar />
      <main className="pl-main">
        <div className="pl-stack">{children}</div>
      </main>
    </div>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: "violet" | "ok" | "warn" }) {
  return <span className="pl-badge" data-tone={tone}>{children}</span>;
}

/** The decorative gradient sweep in the welcome banner. */
export function HeroArt() {
  return (
    <svg className="pl-hero-art" viewBox="0 0 520 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="plg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c9b5f7" />
          <stop offset="100%" stopColor="#6b46dc" />
        </linearGradient>
        <linearGradient id="plg2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#efe8fd" />
          <stop offset="100%" stopColor="#b79bf2" />
        </linearGradient>
      </defs>
      <path d="M250 -40 L520 -40 L520 300 L150 300 Z" fill="url(#plg2)" opacity=".55" />
      <path d="M360 -40 L520 -40 L520 300 L250 300 Z" fill="url(#plg1)" opacity=".9" />
      <path d="M430 -40 L520 -40 L520 180 Z" fill="#ffffff" opacity=".22" />
    </svg>
  );
}
