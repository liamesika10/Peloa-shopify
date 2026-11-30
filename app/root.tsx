import type { LinksFunction, LoaderFunctionArgs } from "react-router";
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from "react-router";
import { isRtl, localeFromRequest } from "./lib/i18n";
import brandStyles from "./styles/brand.css?url";

export const links: LinksFunction = () => [
  { rel: "preconnect", href: "https://cdn.shopify.com" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  // Heebo carries the Hebrew UI, Onest the Latin — the same pair the Peloa site uses.
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;600;700&family=Onest:wght@400;500;600&display=swap",
  },
  { rel: "stylesheet", href: brandStyles },
];

// Shopify passes the merchant's admin language as ?locale=xx-YY.
export const loader = ({ request }: LoaderFunctionArgs) => ({
  locale: localeFromRequest(request),
});

export default function App() {
  const data = useRouteLoaderData("root") as { locale: "he" | "en" } | undefined;
  const locale = data?.locale ?? "en";
  return (
    <html lang={locale} dir={isRtl(locale) ? "rtl" : "ltr"}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <Outlet />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
