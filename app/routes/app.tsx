import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";
import { getBalance, grantTrialIfNew } from "../lib/wallet.server";
import { getCopy, localeFromRequest, type Locale } from "../lib/i18n";
import type { AppShellData } from "../components/ui";

export const loader = async ({ request }: LoaderFunctionArgs): Promise<AppShellData> => {
  const { admin, session } = await authenticate.admin(request);
  await grantTrialIfNew(session.shop);
  const locale = localeFromRequest(request);

  // The shop's display name reads better in the header than the myshopify domain.
  let shopName = "";
  try {
    const response = await admin.graphql(`#graphql
      query shopName { shop { name } }`);
    const { data } = await response.json();
    shopName = data?.shop?.name ?? "";
  } catch {
    shopName = "";
  }

  return {
    // eslint-disable-next-line no-undef
    apiKey: process.env.SHOPIFY_API_KEY || "",
    shopName,
    shopDomain: session.shop,
    credits: await getBalance(session.shop),
    locale,
  };
};

export default function App() {
  const { apiKey, locale } = useLoaderData<typeof loader>();
  const copy = getCopy(locale as Locale);
  return (
    <AppProvider apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">{copy.navStudio}</s-link>
        <s-link href="/app/photoday">{copy.navPhotoDay}</s-link>
        <s-link href="/app/tryon">{copy.navTryOn}</s-link>
        <s-link href="/app/pricing">{copy.navPricing}</s-link>
        <s-link href="/app/account">{copy.navAccount}</s-link>
        <s-link href="/app/about">{copy.navAbout}</s-link>
      </s-app-nav>
      <Outlet />
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
